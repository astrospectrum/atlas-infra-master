import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  CreateK8sClusterSchema,
  CreateServerSchema,
  CreateVmSchema,
  UpdateK8sClusterSchema,
  UpdateServerSchema,
  UpdateVmSchema,
  type CreateK8sClusterInput,
  type CreateServerInput,
  type CreateVmInput,
  type UpdateK8sClusterInput,
  type UpdateServerInput,
  type UpdateVmInput,
} from '@atlas/shared';
import { CurrentUser } from '../access-control/decorators';
import { ParseUuidPipe } from '../common/pipes/parse-uuid.pipe';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import type { UserRow } from '../database/database.types';
import { ServersService } from './servers.service';

@Controller('servers')
export class ServersController {
  constructor(@Inject(ServersService) private readonly serversService: ServersService) {}

  @Get()
  list(@CurrentUser() user: UserRow) {
    return this.serversService.listForUser(user.id);
  }

  @Get(':id')
  getOne(@Param('id', ParseUuidPipe) id: string, @CurrentUser() user: UserRow) {
    return this.serversService.getById(id, user.id);
  }

  @Post()
  create(
    @CurrentUser() user: UserRow,
    @Body(new ZodValidationPipe(CreateServerSchema)) body: CreateServerInput,
  ) {
    return this.serversService.create(user.id, body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUuidPipe) id: string,
    @CurrentUser() user: UserRow,
    @Body(new ZodValidationPipe(UpdateServerSchema)) body: UpdateServerInput,
  ) {
    return this.serversService.update(id, user.id, body);
  }

  @Delete(':id')
  remove(@Param('id', ParseUuidPipe) id: string, @CurrentUser() user: UserRow) {
    return this.serversService.delete(id, user.id);
  }

  @Post(':id/vms')
  addVm(
    @Param('id', ParseUuidPipe) id: string,
    @CurrentUser() user: UserRow,
    @Body(new ZodValidationPipe(CreateVmSchema)) body: CreateVmInput,
  ) {
    return this.serversService.addVm(id, user.id, body);
  }

  @Patch(':id/vms/:vmId')
  updateVm(
    @Param('id', ParseUuidPipe) id: string,
    @Param('vmId', ParseUuidPipe) vmId: string,
    @CurrentUser() user: UserRow,
    @Body(new ZodValidationPipe(UpdateVmSchema)) body: UpdateVmInput,
  ) {
    return this.serversService.updateVm(id, vmId, user.id, body);
  }

  @Delete(':id/vms/:vmId')
  deleteVm(
    @Param('id', ParseUuidPipe) id: string,
    @Param('vmId', ParseUuidPipe) vmId: string,
    @CurrentUser() user: UserRow,
  ) {
    return this.serversService.deleteVm(id, vmId, user.id);
  }

  @Post(':id/k8s-clusters')
  addK8sCluster(
    @Param('id', ParseUuidPipe) id: string,
    @CurrentUser() user: UserRow,
    @Body(new ZodValidationPipe(CreateK8sClusterSchema)) body: CreateK8sClusterInput,
  ) {
    return this.serversService.addK8sCluster(id, user.id, body);
  }

  @Patch(':id/k8s-clusters/:clusterId')
  updateK8sCluster(
    @Param('id', ParseUuidPipe) id: string,
    @Param('clusterId', ParseUuidPipe) clusterId: string,
    @CurrentUser() user: UserRow,
    @Body(new ZodValidationPipe(UpdateK8sClusterSchema)) body: UpdateK8sClusterInput,
  ) {
    return this.serversService.updateK8sCluster(id, clusterId, user.id, body);
  }

  @Delete(':id/k8s-clusters/:clusterId')
  deleteK8sCluster(
    @Param('id', ParseUuidPipe) id: string,
    @Param('clusterId', ParseUuidPipe) clusterId: string,
    @CurrentUser() user: UserRow,
  ) {
    return this.serversService.deleteK8sCluster(id, clusterId, user.id);
  }
}
