import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export const timestamp = { type: 'timestamptz', precision: 3 } as const;
export const UuidKey = () => PrimaryGeneratedColumn('uuid');
export const Created = () => CreateDateColumn(timestamp);
export const Updated = () => UpdateDateColumn(timestamp);
