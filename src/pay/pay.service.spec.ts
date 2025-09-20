import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PayService } from './pay.service';
import { PayDto } from './dto/pay.dto';
import { PayRepository } from './pay.repository';
import { DB_CONNECTION } from '../database/database.module';

describe('PayService', () => {
    let service: PayService;
    let mockDb: any;
    let mockUserRepository: jest.Mocked<PayRepository>;

    beforeEach(async () => {
        mockDb = {};

        mockUserRepository = {
            withTransaction: jest.fn(),
            lockUser: jest.fn(),
            addPaymentHistory: jest.fn(),
            getTotalSpent: jest.fn(),
            updateBalance: jest.fn()
        } as any;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PayService,
                { provide: DB_CONNECTION, useValue: mockDb },
                { provide: PayRepository, useValue: mockUserRepository }
            ]
        }).compile();

        service = module.get<PayService>(PayService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    const mockPayDto: PayDto = {
        user_id: 1,
        action: 'debit',
        amount: 100
    };

    describe('userTransactionPay', () => {
        it('должен успешно обработать транзакцию оплаты', async () => {
            const mockUser = { id: 1, balance: 500 };
            const mockUpdatedUser = { id: 1, balance: 400 };
            const mockInsertResult = [{ insertId: BigInt(1), numInsertedOrUpdatedRows: BigInt(1) }];

            mockUserRepository.withTransaction.mockImplementation(async (callback) => {
                mockUserRepository.lockUser.mockResolvedValue(mockUser);
                mockUserRepository.addPaymentHistory.mockResolvedValue(mockInsertResult);
                mockUserRepository.getTotalSpent.mockResolvedValue(400);
                mockUserRepository.updateBalance.mockResolvedValue(mockUpdatedUser);

                return await callback({} as any);
            });

            const result = await service.userTransactionPay(mockPayDto);

            expect(result).toEqual(mockUpdatedUser);
            expect(mockUserRepository.withTransaction).toHaveBeenCalled();
            expect(mockUserRepository.lockUser).toHaveBeenCalledWith(expect.anything(), 1);
            expect(mockUserRepository.addPaymentHistory).toHaveBeenCalledWith(expect.anything(), mockPayDto);
            expect(mockUserRepository.getTotalSpent).toHaveBeenCalledWith(expect.anything(), 1);
            expect(mockUserRepository.updateBalance).toHaveBeenCalledWith(expect.anything(), 1, 400);
        });

        it('должен выбросить BadRequestException при недостатке средств (отрицательный баланс)', async () => {
            const mockUser = { id: 1, balance: 100 };
            const mockInsertResult = [{ insertId: BigInt(1), numInsertedOrUpdatedRows: BigInt(1) }];

            mockUserRepository.withTransaction.mockImplementation(async (callback) => {
                mockUserRepository.lockUser.mockResolvedValue(mockUser);
                mockUserRepository.addPaymentHistory.mockResolvedValue(mockInsertResult);
                mockUserRepository.getTotalSpent.mockResolvedValue(-50);
                // updateBalance не вызывается
                return await callback({} as any);
            });

            await expect(service.userTransactionPay(mockPayDto)).rejects.toThrow(BadRequestException);
            expect(mockUserRepository.updateBalance).not.toHaveBeenCalled();
        });

        it('должен пройти при нулевом балансе', async () => {
            const mockUser = { id: 1, balance: 100 };
            const mockUpdatedUser = { id: 1, balance: 0 };
            const mockInsertResult = [{ insertId: BigInt(1), numInsertedOrUpdatedRows: BigInt(1) }];

            mockUserRepository.withTransaction.mockImplementation(async (callback) => {
                mockUserRepository.lockUser.mockResolvedValue(mockUser);
                mockUserRepository.addPaymentHistory.mockResolvedValue(mockInsertResult);
                mockUserRepository.getTotalSpent.mockResolvedValue(0);
                mockUserRepository.updateBalance.mockResolvedValue(mockUpdatedUser);

                return await callback({} as any);
            });

            const result = await service.userTransactionPay(mockPayDto);

            expect(result).toEqual(mockUpdatedUser);
            expect(mockUserRepository.updateBalance).toHaveBeenCalledWith(expect.anything(), 1, 0);
        });

        it('должен обработать ошибку репозитория (lockUser)', async () => {
            const repositoryError = new Error('Пользователь не найден');

            mockUserRepository.withTransaction.mockImplementation(async (callback) => {
                mockUserRepository.lockUser.mockRejectedValue(repositoryError);
                return await callback({} as any);
            });

            await expect(service.userTransactionPay(mockPayDto)).rejects.toThrow(repositoryError);
            expect(mockUserRepository.addPaymentHistory).not.toHaveBeenCalled();
            expect(mockUserRepository.getTotalSpent).not.toHaveBeenCalled();
            expect(mockUserRepository.updateBalance).not.toHaveBeenCalled();
        });

        it('должен обработать ошибку при добавлении в историю платежей', async () => {
            const repositoryError = new Error('Ошибка вставки в payments_history');
            const mockUser = { id: 1, balance: 500 };

            mockUserRepository.withTransaction.mockImplementation(async (callback) => {
                mockUserRepository.lockUser.mockResolvedValue(mockUser);
                mockUserRepository.addPaymentHistory.mockRejectedValue(repositoryError);
                return await callback({} as any);
            });

            await expect(service.userTransactionPay(mockPayDto)).rejects.toThrow(repositoryError);
            expect(mockUserRepository.lockUser).toHaveBeenCalled();
            expect(mockUserRepository.getTotalSpent).not.toHaveBeenCalled();
            expect(mockUserRepository.updateBalance).not.toHaveBeenCalled();
        });

        it('должен обработать ошибку базы данных на уровне транзакции', async () => {
            const dbError = new Error('Ошибка подключения к базе данных');

            mockUserRepository.withTransaction.mockRejectedValue(dbError);

            await expect(service.userTransactionPay(mockPayDto)).rejects.toThrow(dbError);
            expect(mockUserRepository.lockUser).not.toHaveBeenCalled();
        });

        it('должен вызывать методы репозитория в правильной последовательности', async () => {
            const callOrder: string[] = [];
            const mockInsertResult = [{ insertId: BigInt(1), numInsertedOrUpdatedRows: BigInt(1) }];

            mockUserRepository.withTransaction.mockImplementation(async (callback) => {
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

                return await callback({} as any);
            });

            await service.userTransactionPay(mockPayDto);

            expect(callOrder).toEqual(['lockUser', 'addPaymentHistory', 'getTotalSpent', 'updateBalance']);
        });
    });
});