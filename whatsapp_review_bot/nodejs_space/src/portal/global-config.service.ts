import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/database/prisma.service';

@Injectable()
export class GlobalConfigService {
    private readonly logger = new Logger(GlobalConfigService.name);

    constructor(private prisma: PrismaService) { }

    async getConfig(key: string): Promise<string | null> {
        const config = await this.prisma.globalConfig.findUnique({
            where: { key },
        });
        return config?.value || null;
    }

    async setConfig(key: string, value: string, description?: string) {
        return this.prisma.globalConfig.upsert({
            where: { key },
            update: { value, description },
            create: { key, value, description },
        });
    }

    async getAllConfigs() {
        const configs = await this.prisma.globalConfig.findMany();
        return configs.reduce((acc, config) => {
            acc[config.key] = config.value;
            return acc;
        }, {} as Record<string, string>);
    }

    async updateBatch(configs: Record<string, string>) {
        const ops = Object.entries(configs).map(([key, value]) =>
            this.prisma.globalConfig.upsert({
                where: { key },
                update: { value },
                create: { key, value },
            }),
        );
        return Promise.all(ops);
    }
}
