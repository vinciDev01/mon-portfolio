import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { URL_MAX } from './telechargement';

export class ImportUrlDto {
  @ApiProperty({ example: 'https://upload.wikimedia.org/.../logo.png' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(URL_MAX)
  url: string;

  @ApiProperty({ example: 'organizations' })
  @IsString()
  @Matches(/^[a-z0-9_-]{1,40}$/i)
  category: string;
}
