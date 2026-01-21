// src/products/dto/create-product.dto.ts
import { IsNotEmpty, IsString, IsNumber, Min, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProductDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  @Type(() => Number) // แปลงจาก string → number
  price: number;

  @IsOptional()
  @IsString()
  description?: string;
}
