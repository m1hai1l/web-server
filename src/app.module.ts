import { PayModule } from './pay/pay.module';
import { Module, } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';


@Module({
    imports: [
        PayModule,
        ConfigModule.forRoot({
            isGlobal: true,
            envFilePath: '.env',
        }),
    ],
    controllers: [],
    providers: []
})
export class AppModule { }
