import { Inject, Injectable } from '@nestjs/common';
import { InsertResult, Kysely, sql, Transaction } from 'kysely';
import { Database } from '../database/shema';
import { PayDto } from './dto/pay.dto';
import { DB_CONNECTION } from '../database/database.module';
import { PayResult } from '../common/interface/result.pay.interface';



@Injectable()
export class PayRepository {
    constructor(
        @Inject(DB_CONNECTION)
        private readonly db: Kysely<Database>,
    ) { }

    async withTransaction(fn: (trx: Transaction<Database>) => Promise<PayResult>): Promise<PayResult> {
        return this.db
            .transaction()
            .setIsolationLevel('repeatable read')
            .execute(fn);
    }

    async lockUser(trx: Transaction<Database>, userId: number): Promise<{ id: number; balance: number; }> {
        return await trx
            .selectFrom('users')
            .selectAll()
            .where('id', '=', userId)
            .forUpdate()
            .executeTakeFirstOrThrow();
    }

    async addPaymentHistory(trx: Transaction<Database>, dto: PayDto): Promise<InsertResult[]> {
        return await trx
            .insertInto('payments_history')
            .values({
                user_id: dto.user_id,
                action: dto.action,
                amount: dto.amount,
            })
            .execute();
    }

    async getTotalSpent(trx: Transaction<Database>, userId: number): Promise<number> {
        const result = await trx
            .selectFrom('payments_history')
            .select(
                sql<number>`
                COALESCE(
                    SUM(
                    CASE 
                        WHEN action = 'initbalance' THEN amount
                        ELSE -amount
                    END
                    ), 0
                )
                `.as('balance'),
            )
            .where('user_id', '=', userId)
            .executeTakeFirstOrThrow();

        return result.balance;
    }

    async updateBalance(trx: Transaction<Database>, id: number, balance: number): Promise<{ id: number; balance: number }> {
        return await trx
            .updateTable('users')
            .set({ balance })
            .where('id', '=', id)
            .returning(['id', 'balance'])
            .executeTakeFirstOrThrow();
    }



}