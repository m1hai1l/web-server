import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { Database } from './database/shema';
import { PayDto } from './dto/pay.dto';
import { UserRepository } from './app.repository';

@Injectable()
export class AppService {
    constructor(
        @Inject('DB') private db: Kysely<Database>,
        private readonly userRepository: UserRepository
    ) { }
    private readonly logger = new Logger(AppService.name);

    async UserTransactionPay(dto: PayDto): Promise<{ id: number; balance: number }> {
        const startTime = Date.now();
        this.logger.log(`Начинаем транзакцию для пользователя ${dto.user_id}, действие: ${dto.action}`);

        try {
            return await this.db
                .transaction()
                .setIsolationLevel('repeatable read')
                .execute(async (trx) => {

                    this.logger.log(`Блокируем пользователя ${dto.user_id}`);
                    const user = await this.userRepository.lockUser(trx, dto.user_id);


                    this.logger.log(`Добавляем запись в историю платежей для пользователя ${dto.user_id}`);
                    await this.userRepository.addPaymentHistory(trx, dto);


                    this.logger.log(`Пересчитываем баланс для пользователя ${dto.user_id}`);
                    const result = await this.userRepository.getTotalSpent(trx, dto.user_id);

                    if (result < 0) {
                        this.logger.warn(`Недостаточно средств для пользователя ${dto.user_id}.`);
                        throw new BadRequestException('Недостаточно средств');
                    }


                    this.logger.log(`Обновляем баланс пользователя ${dto.user_id}`);
                    const updatedUser = await this.userRepository.updateBalance(trx, dto.user_id, result);

                    const executionTime = Date.now() - startTime;
                    this.logger.log(`Транзакция успешно завершена для пользователя ${dto.user_id}. Время выполнения: ${executionTime}ms`);

                    return updatedUser;
                });
        } catch (error) {
            const executionTime = Date.now() - startTime;
            this.logger.error(`Ошибка в транзакции для пользователя ${dto.user_id}: ${error.message}. Время выполнения: ${executionTime}ms`, error.stack);
            throw error;
        }
    }
}
