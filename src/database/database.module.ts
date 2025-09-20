import { Module, Global } from '@nestjs/common';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { Database } from './shema';
import { ConfigService } from '@nestjs/config';

export const DB_CONNECTION = Symbol('DB_CONNECTION');

@Global()
@Module({
    providers: [
        {
            provide: DB_CONNECTION,
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => {
                const dialect = new PostgresDialect({
                    pool: new Pool({
                        host: configService.get<string>('DB_HOST'),
                        port: configService.get<number>('DB_PORT'),
                        user: configService.get<string>('DB_USERNAME'),
                        password: configService.get<string>('DB_PASSWORD'),
                        database: configService.get<string>('DB_DATABASE'),
                    }),
                });

                return new Kysely<Database>({
                    dialect,
                });
            },
        },
    ],
    exports: [DB_CONNECTION],
})
export class DatabaseModule { }