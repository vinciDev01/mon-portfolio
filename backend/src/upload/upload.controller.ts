import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { ImportUrlDto } from './import-url.dto';
import { UploadService } from './upload.service';

@ApiTags('upload')
@Controller('upload')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @ApiOperation({ summary: 'Upload a file and convert to WebP' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        category: { type: 'string', example: 'technologies' },
      },
      required: ['file', 'category'],
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_req, file, callback) => {
        if (
          !file.mimetype.startsWith('image/') &&
          file.mimetype !== 'application/pdf'
        ) {
          return callback(
            new BadRequestException('Only image and PDF files are allowed'),
            false,
          );
        }
        callback(null, true);
      },
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body('category') category: string,
  ): Promise<{ path: string }> {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    if (!category || category.trim() === '') {
      throw new BadRequestException('Category is required');
    }

    const filePath = await this.uploadService.uploadFile(
      file,
      categorieSure(category),
    );
    return { path: filePath };
  }

  @Post('url')
  @ApiOperation({
    summary: "Telecharge une fois l'image d'une URL HTTPS et la stocke en WebP",
  })
  async importerUrl(@Body() dto: ImportUrlDto): Promise<{ path: string }> {
    return {
      path: await this.uploadService.importerDepuisUrl(
        dto.url,
        categorieSure(dto.category),
      ),
    };
  }
}

/** La categorie devient un nom de dossier sans danger. */
function categorieSure(category: string): string {
  return category.trim().replace(/[^a-z0-9_-]/gi, '-');
}
