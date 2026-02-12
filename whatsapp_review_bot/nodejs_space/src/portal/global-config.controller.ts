import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { GlobalConfigService } from './global-config.service';

@Controller('global-config')
export class GlobalConfigController {
    constructor(private readonly globalConfigService: GlobalConfigService) { }

    @Get()
    async getConfigs() {
        return this.globalConfigService.getAllConfigs();
    }

    @Patch()
    async updateConfigs(@Body() configs: Record<string, string>) {
        return this.globalConfigService.updateBatch(configs);
    }
}
