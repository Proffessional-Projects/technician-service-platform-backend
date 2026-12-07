import { Prisma, PrismaClient } from '@prisma/client';
import PrismaRuntime from '@prisma/client/runtime/library';

import PrismaTypes = PrismaRuntime.Types;

export { PrismaTypes };

export type Models = keyof typeof Prisma.ModelName;
export type Model = Prisma.ModelName;
export type PrismaModelName = Models;

export type PrismaModel<N extends PrismaModelName = PrismaModelName> =
  PrismaTypes.Result.DefaultSelection<PrismaModelPayload<N>>;

export type PrismaModelType<N extends PrismaModelName = PrismaModelName> =
  Prisma.TypeMap['model'][N];

export type PrismaModelPayload<N extends PrismaModelName = PrismaModelName> =
  PrismaModelType<N>['payload'];

export type PrismaModels = { [N in Prisma.ModelName]: PrismaModel<N> };

export type ArgsType<T extends Models> =
  Prisma.TypeMap['model'][T]['operations']['findMany']['args'];

export type PrismaWhereType<T extends Models> = NonNullable<ArgsType<T>['where']>;

export type PrismaIncludeType<T extends Models> = NonNullable<ArgsType<T>['include']>;

export type PrismaModelProp<N extends PrismaModelName = PrismaModelName> = Uncapitalize<N>;

export type PrismaModelDelegate<N extends PrismaModelName = PrismaModelName> =
  PrismaClient[PrismaModelProp<N>];

export type PrismaModelDelegates = {
  [N in Prisma.ModelName]: PrismaModelDelegate<N>;
};
export type AndType<T extends Models> = NonNullable<PrismaWhereType<T>['AND']>;
