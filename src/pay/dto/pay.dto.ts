import { IsNumber, IsString, IsPositive, IsInt, IsIn, Min, Validate } from 'class-validator';
import { Transform } from 'class-transformer';
import { UserExistsValidator } from '../../common/validators/id.validator';
import { NotInitBalanceValidator } from '../../common/validators/action.validator';

export class PayDto {
    @IsInt({ message: 'user_id должен быть целым числом' })
    @IsPositive({ message: 'user_id должен быть положительным числом' })
    @Validate(UserExistsValidator)
    user_id: number;

    @IsString({ message: 'action должен быть строкой' })
    @Validate(NotInitBalanceValidator)
    action: string;

    @IsNumber({}, { message: 'amount должен быть числом' })
    @IsPositive({ message: 'amount должен быть положительным числом' })
    @Min(0.01, { message: 'amount должен быть больше 0.01' })
    @Transform(({ value }) => parseFloat(value))
    amount: number;
}