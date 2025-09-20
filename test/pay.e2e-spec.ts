import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { Kysely } from 'kysely';
import { DB_CONNECTION } from '../src/database/database.module';


describe('PayController (e2e)', () => {
    let app: INestApplication;
    let db: Kysely<any>;

    beforeAll(async () => {

        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();


        app.useGlobalPipes(
            new ValidationPipe({
                whitelist: true,
                forbidNonWhitelisted: true,
                transform: true,
            }),
        );

        db = moduleFixture.get(DB_CONNECTION);
        await app.init();
    });

    beforeEach(async () => {
        await db.deleteFrom('payments_history').where('user_id', '=', 1).execute();
        await db.deleteFrom('users').where('id', '=', 1).execute();
        await db.insertInto('users').values({ id: 1, balance: 1000 }).execute();
        await db.insertInto('payments_history').values({ user_id: 1, action: 'initbalance', amount: 1000 }).execute()
    });

    afterEach(async () => {
        await db.deleteFrom('payments_history').where('user_id', '=', 1).execute();
        await db.deleteFrom('users').where('id', '=', 1).execute();
        await db.insertInto('users').values({ id: 1, balance: 1000 }).execute();
        await db.insertInto('payments_history').values({ user_id: 1, action: 'initbalance', amount: 1000 }).execute()

    });

    afterAll(async () => {
        await db.destroy();
        await app.close();
    });

    describe('POST /pay', () => {
        it('должен успешно списать деньги', async () => {
            const paymentData = {
                user_id: 1,
                action: 'debit',
                amount: 100.5
            };

            const response = await request(app.getHttpServer())
                .post('/pay')
                .send(paymentData)
                .expect(200);

            expect(response.body).toHaveProperty('id');
            expect(response.body.balance).toBe("899.50");
        });

        it('должен вернуть ошибку при недостатке средств', async () => {
            const paymentData = {
                user_id: 1,
                action: 'debit',
                amount: 2000
            };

            const response = await request(app.getHttpServer())
                .post('/pay')
                .send(paymentData)
                .expect(400);


            expect(response.body.message).toContain('Недостаточно средств');
        });

        it('должен валидировать user_id', async () => {
            const paymentData = {
                user_id: 999,
                action: 'debit',
                amount: 100
            };

            const response = await request(app.getHttpServer())
                .post('/pay')
                .send(paymentData)
                .expect(400);

            expect(response.body.message).toContain('Пользователь с таким ID не найден');
        });

        it('должен валидировать amount', async () => {
            const paymentData = {
                user_id: 1,
                action: 'debit',
                amount: -50
            };

            const response = await request(app.getHttpServer())
                .post('/pay')
                .send(paymentData)
                .expect(400);

            expect(response.body.message).toContain('amount должен быть положительным числом');
        });

        it('должен отклонять лишние поля', async () => {
            const paymentData = {
                user_id: 1,
                action: 'debit',
                amount: 100,
                extra_field: 'not_allowed'
            };

            const response = await request(app.getHttpServer())
                .post('/pay')
                .send(paymentData)
                .expect(400);

            expect(response.body.message).toContain('property extra_field should not exist');
        });
    });
});