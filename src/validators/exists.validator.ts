import { ValidatorConstraint, ValidatorConstraintInterface, ValidationArguments } from 'class-validator';
import { Injectable } from '@nestjs/common';

@ValidatorConstraint({ name: 'UserExists' })
@Injectable()
export class UserExistsValidator implements ValidatorConstraintInterface {
    async validate(user_id: number, args: ValidationArguments) {
        return user_id === 1;
    }

    defaultMessage(args: ValidationArguments) {
        return 'Пользователь с таким ID не найден';
    }
}