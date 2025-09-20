import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { AppService } from './app.service';
import { UserRepository } from './app.repository';
import { PayDto } from './dto/pay.dto';

describe('AppService', () => {
    let service: AppService;
    let mockDb: any;
    let mockUserRepository: jest.Mocked<UserRepository>;
    let mockTransaction: any;

    beforeEach(async () => {
        mockTransaction = {
            setIsolationLevel: jest.fn().mockReturnThis(),
            execute: jest.fn()
        };

        mockDb = {
            transaction: jest.fn().mockReturnValue(mockTransaction)
        };

        mockUserRepository = {
            lockUser: jest.fn(),
            addPaymentHistory: jest.fn(),
            getTotalSpent: jest.fn(),
            updateBalance: jest.fn()
        } as any;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AppService,
                { provide: 'DB', useValue: mockDb },
                { provide: UserRepository, useValue: mockUserRepository }
            ]
        }).compile();

        service = module.get<AppService>(AppService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    const mockPayDto: PayDto = {
        user_id: 1,
        action: 'debit',
        amount: 100
    };

    describe('UserTransactionPay', () => {
        it('должен успешно обработать транзакцию оплаты', async () => {
            const mockUser = { id: 1, balance: 500 };
            const mockUpdatedUser = { id: 1, balance: 400 };
            const mockInsertResult = [{ insertId: BigInt(1), numInsertedOrUpdatedRows: BigInt(1) }];

            mockTransaction.execute.mockImplementation(async (callback) => {
                return await callback(mockTransaction);
            });

            mockUserRepository.lockUser.mockResolvedValue(mockUser);
            mockUserRepository.addPaymentHistory.mockResolvedValue(mockInsertResult);
            mockUserRepository.getTotalSpent.mockResolvedValue(400);
            mockUserRepository.updateBalance.mockResolvedValue(mockUpdatedUser);

            const result = await service.UserTransactionPay(mockPayDto);

            expect(result).toEqual(mockUpdatedUser);
            expect(mockDb.transaction).toHaveBeenCalled();
            expect(mockTransaction.setIsolationLevel).toHaveBeenCalledWith('repeatable read');
            expect(mockUserRepository.lockUser).toHaveBeenCalledWith(mockTransaction, 1);
            expect(mockUserRepository.addPaymentHistory).toHaveBeenCalledWith(mockTransaction, mockPayDto);
            expect(mockUserRepository.getTotalSpent).toHaveBeenCalledWith(mockTransaction, 1);
            expect(mockUserRepository.updateBalance).toHaveBeenCalledWith(mockTransaction, 1, 400);
        });

        it('должен выбросить BadRequestException при недостатке средств (отрицательный баланс)', async () => {
            const mockUser = { id: 1, balance: 100 };
            const mockInsertResult = [{ insertId: BigInt(1), numInsertedOrUpdatedRows: BigInt(1) }];

            mockTransaction.execute.mockImplementation(async (callback) => {
                return await callback(mockTransaction);
            });

            mockUserRepository.lockUser.mockResolvedValue(mockUser);
            mockUserRepository.addPaymentHistory.mockResolvedValue(mockInsertResult);
            // Отрицательный баланс должен вызвать ошибку
            mockUserRepository.getTotalSpent.mockResolvedValue(-50);

            await expect(service.UserTransactionPay(mockPayDto)).rejects.toThrow(BadRequestException);
            await expect(service.UserTransactionPay(mockPayDto)).rejects.toThrow('Недостаточно средств');

            expect(mockUserRepository.updateBalance).not.toHaveBeenCalled();
        });

        it('должен пройти при нулевом балансе', async () => {
            const mockUser = { id: 1, balance: 100 };
            const mockUpdatedUser = { id: 1, balance: 0 };
            const mockInsertResult = [{ insertId: BigInt(1), numInsertedOrUpdatedRows: BigInt(1) }];

            mockTransaction.execute.mockImplementation(async (callback) => {
                return await callback(mockTransaction);
            });

            mockUserRepository.lockUser.mockResolvedValue(mockUser);
            mockUserRepository.addPaymentHistory.mockResolvedValue(mockInsertResult);
            // Нулевой баланс допустим
            mockUserRepository.getTotalSpent.mockResolvedValue(0);
            mockUserRepository.updateBalance.mockResolvedValue(mockUpdatedUser);

            const result = await service.UserTransactionPay(mockPayDto);

            expect(result).toEqual(mockUpdatedUser);
            expect(mockUserRepository.updateBalance).toHaveBeenCalledWith(mockTransaction, 1, 0);
        });

        it('должен обработать ошибки базы данных на уровне транзакции', async () => {
            const dbError = new Error('Ошибка подключения к базе данных');

            mockTransaction.execute.mockRejectedValue(dbError);

            await expect(service.UserTransactionPay(mockPayDto)).rejects.toThrow(dbError);

            expect(mockDb.transaction).toHaveBeenCalled();
        });

        it('должен обработать ошибку при блокировке пользователя', async () => {
            const repositoryError = new Error('Пользователь не найден');

            mockTransaction.execute.mockImplementation(async (callback) => {
                return await callback(mockTransaction);
            });

            mockUserRepository.lockUser.mockRejectedValue(repositoryError);

            await expect(service.UserTransactionPay(mockPayDto)).rejects.toThrow(repositoryError);

            // Проверяем, что последующие методы не вызывались
            expect(mockUserRepository.addPaymentHistory).not.toHaveBeenCalled();
            expect(mockUserRepository.getTotalSpent).not.toHaveBeenCalled();
            expect(mockUserRepository.updateBalance).not.toHaveBeenCalled();
        });

        it('должен обработать ошибку при добавлении в историю платежей', async () => {
            const repositoryError = new Error('Ошибка вставки в payments_history');
            const mockUser = { id: 1, balance: 500 };

            mockTransaction.execute.mockImplementation(async (callback) => {
                return await callback(mockTransaction);
            });

            mockUserRepository.lockUser.mockResolvedValue(mockUser);
            mockUserRepository.addPaymentHistory.mockRejectedValue(repositoryError);

            await expect(service.UserTransactionPay(mockPayDto)).rejects.toThrow(repositoryError);

            expect(mockUserRepository.lockUser).toHaveBeenCalled();
            expect(mockUserRepository.getTotalSpent).not.toHaveBeenCalled();
            expect(mockUserRepository.updateBalance).not.toHaveBeenCalled();
        });

        it('должен правильно установить уровень изоляции транзакции', async () => {
            const mockUser = { id: 1, balance: 500 };
            const mockUpdatedUser = { id: 1, balance: 400 };
            const mockInsertResult = [{ insertId: BigInt(1), numInsertedOrUpdatedRows: BigInt(1) }];

            mockTransaction.execute.mockImplementation(async (callback) => {
                return await callback(mockTransaction);
            });

            mockUserRepository.lockUser.mockResolvedValue(mockUser);
            mockUserRepository.addPaymentHistory.mockResolvedValue(mockInsertResult);
            mockUserRepository.getTotalSpent.mockResolvedValue(400);
            mockUserRepository.updateBalance.mockResolvedValue(mockUpdatedUser);

            await service.UserTransactionPay(mockPayDto);

            expect(mockDb.transaction).toHaveBeenCalled();
            expect(mockTransaction.setIsolationLevel).toHaveBeenCalledWith('repeatable read');
        });

        it('должен вызывать методы репозитория в правильной последовательности', async () => {
            const callOrder: string[] = [];
            const mockInsertResult = [{ insertId: BigInt(1), numInsertedOrUpdatedRows: BigInt(1) }];

            mockTransaction.execute.mockImplementation(async (callback) => {
                return await callback(mockTransaction);
            });

            mockUserRepository.lockUser.mockImplementation(async () => {
                callOrder.push('lockUser');
                return { id: 1, balance: 500 };
            });

            mockUserRepository.addPaymentHistory.mockImplementation(async () => {
                callOrder.push('addPaymentHistory');
                return mockInsertResult;
            });

            mockUserRepository.getTotalSpent.mockImplementation(async () => {
                callOrder.push('getTotalSpent');
                return 400;
            });

            mockUserRepository.updateBalance.mockImplementation(async () => {
                callOrder.push('updateBalance');
                return { id: 1, balance: 400 };
            });

            await service.UserTransactionPay(mockPayDto);

            expect(callOrder).toEqual(['lockUser', 'addPaymentHistory', 'getTotalSpent', 'updateBalance']);
        });
    });
});