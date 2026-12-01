#!/usr/bin/env bash
# App template v1 (bro-devs-go/app-template). IDENTICAL in every app repo: change it in app-template
# and copy it everywhere (with ci/app.gitlab-ci.yml), never edit one copy.
#
# Deploys THIS app from its protected main pipeline (job `deploy`), with the image image:build just
# pushed (CI_REGISTRY_IMAGE@IMAGE_DIGEST), through KUBE_CONTEXT (the apps-production agent).
#
# Per app, in the repository:
#   deploy/app.env       APP_NAMESPACE (default company-apps), APP_DEPLOYMENT, APP_CONTAINER
#   deploy/k8s/          kustomization of everything but the migrate Job (Deployment, ConfigMap,
#                        ServiceAccount, NetworkPolicies, Service, Ingress, PVC, SealedSecrets)
#   deploy/k8s/migrate/  optional: the migrate Job only, run before the rollout
#   deploy/precheck.sh   optional: refuses the deploy (exit != 0) when the app must not be touched
#                        (e.g. a cutover marker); runs with KUBE_CONTEXT and APP_* set
# In every file of deploy/, `__APP__` becomes the project name and `__IMAGE__` the registry image
# (a project made from app-template deploys as <project-name> without any edit).
#
# Steps:
#   1. skip a superseded pipeline (this commit is no longer the head of the default branch);
#   2. deploy/precheck.sh;
#   3. refuse a pipeline older than the deployed one (annotation company.io/gitlab-pipeline-id);
#   4. migrate Job, when the image or the rendered Job differs from the last run (annotation
#      spectrum-infra/migrate-sha): the old Job is deleted (immutable), applied, awaited;
#      a failed migration stops the deploy before the rollout;
#   5. server-side apply of deploy/k8s, field manager spectrum-infra (the manager our live objects
#      were created with, so fields removed from Git are removed from the cluster), the image digest,
#      company.io/revision on the pod template and the two annotations above;
#   6. rollout status, then a check that the Deployment runs this image.
# First install (no Deployment yet): 5 before 4, so the Job finds its ServiceAccount and policies.
set -euo pipefail
die() { echo "deploy.sh: $*" >&2; exit 1; }
note() { echo "deploy.sh: $*"; }

cd "${CI_PROJECT_DIR:-$(git rev-parse --show-toplevel)}"
for name in CI_REGISTRY_IMAGE CI_COMMIT_SHA CI_PIPELINE_ID CI_PROJECT_NAME CI_DEFAULT_BRANCH KUBE_CONTEXT; do
  [[ -n ${!name:-} ]] || die "$name is not set (run from the CI job \`deploy\`)"
done
[[ ${IMAGE_DIGEST:-} =~ ^sha256:[0-9a-f]{64}$ ]] ||
  die "IMAGE_DIGEST is '${IMAGE_DIGEST:-}': the job needs image:build with artifacts (dotenv)"
ref=$CI_REGISTRY_IMAGE@$IMAGE_DIGEST

# Work on a copy of deploy/ with the template placeholders filled in.
work=$(mktemp -d "$PWD/.deploy.XXXXXX")
trap 'rm -rf "$work"' EXIT
cp -R deploy "$work/deploy"
{ grep -rl -e __APP__ -e __IMAGE__ "$work/deploy" || true; } | while IFS= read -r file; do
  sed -i -e "s|__APP__|$CI_PROJECT_NAME|g" -e "s|__IMAGE__|$CI_REGISTRY_IMAGE|g" "$file"
done
APP_NAMESPACE=company-apps APP_DEPLOYMENT='' APP_CONTAINER=''
# shellcheck source=/dev/null
source "$work/deploy/app.env"
name_re='^[a-z0-9]([-a-z0-9]*[a-z0-9])?$'
for name in APP_NAMESPACE APP_DEPLOYMENT APP_CONTAINER; do
  [[ ${!name} =~ $name_re ]] || die "deploy/app.env: $name '${!name}' is not a Kubernetes name"
done
export APP_NAMESPACE APP_DEPLOYMENT APP_CONTAINER KUBE_CONTEXT
k() { kubectl --context "$KUBE_CONTEXT" -n "$APP_NAMESPACE" "$@"; }
ssa=(apply --server-side --force-conflicts --field-manager=spectrum-infra)

# 1. superseded pipeline
head=$(git ls-remote origin "refs/heads/$CI_DEFAULT_BRANCH" | cut -f1)
if [[ $head != "$CI_COMMIT_SHA" ]]; then
  note "skipping: $CI_COMMIT_SHA is no longer the head of $CI_DEFAULT_BRANCH ($head)"
  exit 0
fi

# 2. app-specific precheck
if [[ -f $work/deploy/precheck.sh ]]; then
  bash "$work/deploy/precheck.sh" || die "deploy/precheck.sh refused the deploy"
fi

# 3. live state; an older pipeline never overwrites a newer release
existing=$(k get deployment "$APP_DEPLOYMENT" --ignore-not-found -o name)
current='' last_sha=''
if [[ -n $existing ]]; then
  current=$(k get deployment "$APP_DEPLOYMENT" -o "jsonpath={.spec.template.spec.containers[?(@.name=='$APP_CONTAINER')].image}")
  last_sha=$(k get deployment "$APP_DEPLOYMENT" -o "jsonpath={.metadata.annotations['spectrum-infra/migrate-sha']}")
  previous=$(k get deployment "$APP_DEPLOYMENT" -o "jsonpath={.metadata.annotations['company.io/gitlab-pipeline-id']}")
  if [[ ${previous:-0} =~ ^[0-9]+$ ]] && (( ${previous:-0} > CI_PIPELINE_ID )); then
    die "pipeline $CI_PIPELINE_ID is older than the deployed release (pipeline $previous)"
  fi
fi

# render DIR [ANNOTATIONS_JSON]: DIR (below $work) with this image and, for the app, the release
# annotations.
render() {
  local dir=$1 annotations=${2:-} root
  root=$(mktemp -d "$work/render.XXXXXX")
  {
    echo 'apiVersion: kustomize.config.k8s.io/v1beta1'
    echo 'kind: Kustomization'
    echo "resources: [\"../${dir#"$work"/}\"]"
    echo "images: [{name: \"$CI_REGISTRY_IMAGE\", digest: \"$IMAGE_DIGEST\"}]"
    if [[ -n $annotations ]]; then
      echo "patches:"
      echo "  - target: {kind: Deployment, name: \"$APP_DEPLOYMENT\"}"
      printf '    patch: %s\n' "$(printf '{"apiVersion":"apps/v1","kind":"Deployment","metadata":{"name":"%s","annotations":%s},"spec":{"template":{"metadata":{"annotations":{"company.io/revision":"%s"}}}}}' \
        "$APP_DEPLOYMENT" "$annotations" "$CI_COMMIT_SHA" | sed "s/'/''/g; s/^/'/; s/\$/'/")"
    fi
  } > "$root/kustomization.yaml"
  kubectl kustomize "$root"
}

migrate='' sha='' job=''
if [[ -d $work/deploy/k8s/migrate ]]; then
  migrate=$(render "$work/deploy/k8s/migrate")
  sha=$(printf '%s\n' "$migrate" | sha256sum | cut -d' ' -f1)
  job=$(printf '%s\n' "$migrate" | awk '/^kind: Job$/ { j = 1 } j && /^  name: / { print $2; exit }')
  [[ -n $job ]] || die "no Job in deploy/k8s/migrate"
fi

run_migrate() {
  local i state=
  k delete job "$job" --ignore-not-found --wait=true
  printf '%s\n' "$migrate" | k "${ssa[@]}" -f -
  for ((i = 0; i < 120; i++)); do
    state=$(k get job "$job" -o jsonpath='{range .status.conditions[?(@.status=="True")]}{.type}{" "}{end}')
    case " $state " in
      *" Complete "*) k logs "job/$job" --tail=20 || true; return 0 ;;
      *" Failed "*) k logs "job/$job" --tail=50 || true; die "$job failed; $APP_DEPLOYMENT was NOT changed" ;;
    esac
    sleep 5
  done
  die "$job did not finish in 600s"
}

annotations() { # annotations [MIGRATE_SHA]
  if [[ -n ${1:-} ]]; then
    printf '{"company.io/gitlab-pipeline-id":"%s","spectrum-infra/migrate-sha":"%s"}' "$CI_PIPELINE_ID" "$1"
  else
    printf '{"company.io/gitlab-pipeline-id":"%s"}' "$CI_PIPELINE_ID"
  fi
}

if [[ -z $existing ]]; then
  note "first install of $APP_NAMESPACE/$APP_DEPLOYMENT"
  render "$work/deploy/k8s" "$(annotations)" | k "${ssa[@]}" -f -
  if [[ -n $job ]]; then
    run_migrate
    k annotate deployment "$APP_DEPLOYMENT" --overwrite "spectrum-infra/migrate-sha=$sha"
  fi
else
  if [[ -n $job && ( $current != "$ref" || $last_sha != "$sha" ) ]]; then
    run_migrate
  elif [[ -n $job ]]; then
    note "image and migrate Job unchanged; no migration"
  fi
  render "$work/deploy/k8s" "$(annotations "$sha")" | k "${ssa[@]}" -f -
fi

k rollout status "deployment/$APP_DEPLOYMENT" --timeout=300s
running=$(k get deployment "$APP_DEPLOYMENT" -o "jsonpath={.spec.template.spec.containers[?(@.name=='$APP_CONTAINER')].image}")
[[ $running == "$ref" ]] || die "$APP_DEPLOYMENT runs '$running', expected $ref (is APP_CONTAINER right?)"
note "$APP_NAMESPACE/$APP_DEPLOYMENT runs $ref"
