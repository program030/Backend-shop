// src/products/products.service.ts
import { Injectable, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { SearchProductDto } from './dto/search-product.dto';
import { Product } from './entities/product.entity';
import { safeUnlinkByRelativePath } from '../common/utils/file.utils';
@Injectable()
export class ProductsService {
  // Inject Product Model เข้ามาใช้งาน โดยเก็บไว้ในตัวแปรชื่อ productModel
  constructor(
    @InjectModel(Product.name) private productModel: Model<Product>,
  ) { }
  private toPublicImagePath(filePath: string): string {
    const normalized = filePath.replace(/\\/g, '/'); // กัน Windows path
    // ตัด 'uploads/' หรือ './uploads/' ออกให้หมด
    return normalized
      .replace(/^\.?\/?uploads\//, '')
      .replace(/^uploads\//, '');
  }
  async create(dto: CreateProductDto, file?: Express.Multer.File) {
    const diskPath = file?.path?.replace(/\\/g, '/'); // เช่น uploads/products/uuid.jpg
    const imageUrl = diskPath ? this.toPublicImagePath(diskPath) : undefined; // products/uuid.jpg

    try {
      return await this.productModel.create({
        ...dto,
        ...(imageUrl ? { imageUrl } : {}),
      });
    } catch (err) {
      if (diskPath) await safeUnlinkByRelativePath(diskPath); // ลบ "disk path" เท่านั้น
      throw new InternalServerErrorException('Create product failed');
    }
  }

  // --- ค้นหาข้อมูล (Search) ---
  async search(query: SearchProductDto): Promise<Product[]> {
    const filter: any = {};

    // ถ้ามี name ให้ค้นหาโดยใช้ regex (case-insensitive)
    if (query.name) {
      filter.name = { $regex: query.name, $options: 'i' };
    }

    // ถ้ามี minPrice หรือ maxPrice ให้กำหนด price range
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      filter.price = {};
      if (query.minPrice !== undefined) {
        filter.price.$gte = query.minPrice;
      }
      if (query.maxPrice !== undefined) {
        filter.price.$lte = query.maxPrice;
      }
    }

    // สร้าง Query
    let queryBuilder = this.productModel.find(filter);

    // ถ้ามี sort ให้ sort ข้อมูล
    if (query.sort) {
      if (query.sort === 'price_asc') {
        queryBuilder = queryBuilder.sort({ price: 1 });
      } else if (query.sort === 'price_desc') {
        queryBuilder = queryBuilder.sort({ price: -1 });
      }
    }

    return queryBuilder.exec();
  }

  // --- ดึงข้อมูลทั้งหมด (Read All) ---
  // Promise = สัญญาว่าจะคืนค่าในอนาคต (หลังจากรอการทำงานของ Database เสร็จ)
  async findAll(): Promise<Product[]> {
    // ใช้ .exec() เพื่อรันคำสั่ง Query และคืนค่า
    return this.productModel.find().exec();
  }

  // --- ดึงข้อมูลรายตัว (Read One) ---
  async findOne(id: string): Promise<Product> {
    // await รอผลลัพธ์จากการค้นหาใน Database เพื่อเก็บลงตัวแปร product ไปตรวจสอบต่อ
    const product = await this.productModel.findById(id).exec();

    // ดัก Error: ถ้าหาไม่เจอ ให้โยน Error 404 ออกไป
    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }
    return product;
  }

  // --- แก้ไขข้อมูล (Update) ---
  async update(id: string, updateProductDto: UpdateProductDto): Promise<Product> {
    const updatedProduct = await this.productModel
      .findByIdAndUpdate(
        id,
        updateProductDto,
        { new: true } // สำคัญ!: Option นี้บอกให้คืนค่าข้อมูล "ใหม่" หลังแก้แล้วกลับมา (ถ้าไม่ใส่จะได้ค่าเก่า)
      )
      .exec();

    // ดัก Error: ถ้าหาไม่เจอ
    if (!updatedProduct) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }
    return updatedProduct;
  }

  // --- ลบข้อมูล (Delete) ---
  async remove(id: string): Promise<Product> {
    const deletedProduct = await this.productModel.findByIdAndDelete(id).exec();

    // ดัก Error: ถ้าหาไม่เจอ
    if (!deletedProduct) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }
    return deletedProduct;
  }
}