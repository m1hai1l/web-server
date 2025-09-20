import { Generated } from 'kysely';

export interface UsersTable {
    id: number;
    balance: number;
}

export interface PaymentsHistoryTable {
    id: Generated<number>;
    user_id: number;
    action: string;
    amount: number;
    ts: Generated<Date>;
}

export interface Database {
    users: UsersTable;
    payments_history: PaymentsHistoryTable;
}