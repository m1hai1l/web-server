import { ValidatorConstraint, ValidatorConstraintInterface, ValidationArguments } from 'class-validator';

@ValidatorConstraint({ name: 'NotInitBalance' })
export class NotInitBalanceValidator implements ValidatorConstraintInterface {
    validate(action: string, args: ValidationArguments) {
        return action !== 'initbalance';
    }

    defaultMessage(args: ValidationArguments) {
        return 'action не может быть initbalance';
    }
}