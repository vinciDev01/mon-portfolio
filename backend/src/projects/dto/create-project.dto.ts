import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CreateCollaboratorDto } from './create-collaborator.dto';
import { MISSIONS_CV_MAX, RESUME_CV_MAX } from '../limite-resume';
import { CheminFichier } from '../../upload/chemin-fichier';

export class CreateProjectDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description:
      'Breve description pour le CV ; vide : le debut de la description',
    nullable: true,
    maxLength: RESUME_CV_MAX,
  })
  @IsOptional()
  @IsString()
  @MaxLength(RESUME_CV_MAX)
  cvSummary?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @CheminFichier()
  photo1Path?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @CheminFichier()
  photo2Path?: string;

  /**
   * L'adresse de la DEMONSTRATION : une video, un bac a sable, une maquette
   * jouable. Ce n'est pas le projet lui-meme, voir `projectUrl`.
   */
  @ApiPropertyOptional({
    description: 'Adresse de la demonstration (video, bac a sable, maquette)',
  })
  @IsOptional()
  @IsUrl()
  demoUrl?: string;

  /**
   * L'adresse du projet LUI-MEME, son site en ligne. Distincte de `demoUrl`,
   * qui ne montre qu'une demonstration.
   *
   * Obligatoirement declaree ICI : le `ValidationPipe` global de `main.ts`
   * tourne avec `whitelist: true`, donc toute propriete du corps de requete
   * qui n'est pas decoree dans ce DTO est SILENCIEUSEMENT retiree avant
   * d'atteindre le service. Le service, lui, n'enumere rien : il etale
   * `...projectData` vers Prisma. Un champ absent d'ici ne serait donc jamais
   * enregistre, sans la moindre erreur.
   */
  @ApiPropertyOptional({
    description: 'Adresse du projet en ligne (le projet lui-meme)',
  })
  @IsOptional()
  @IsUrl()
  projectUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  targetAudience?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description:
      'Experience dans laquelle le projet a ete mene ; null le detache',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  experienceId?: string | null;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({
    type: [String],
    description: 'Array of Technology IDs',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  technologyIds?: string[];

  @ApiPropertyOptional({ type: [CreateCollaboratorDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateCollaboratorDto)
  collaborators?: CreateCollaboratorDto[];

  @ApiPropertyOptional({
    description: 'Version anglaise, pour le CV en anglais ; vide : le francais',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  descriptionEn?: string | null;

  @ApiPropertyOptional({
    description: 'Version anglaise, pour le CV en anglais ; vide : le francais',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(RESUME_CV_MAX)
  cvSummaryEn?: string | null;

  @ApiPropertyOptional({
    description: 'Mes missions sur le projet, une par ligne, pour le CV',
    nullable: true,
    maxLength: MISSIONS_CV_MAX,
  })
  @IsOptional()
  @IsString()
  @MaxLength(MISSIONS_CV_MAX)
  missions?: string | null;

  @ApiPropertyOptional({
    description: 'Version anglaise, pour le CV en anglais ; vide : le francais',
    nullable: true,
    maxLength: MISSIONS_CV_MAX,
  })
  @IsOptional()
  @IsString()
  @MaxLength(MISSIONS_CV_MAX)
  missionsEn?: string | null;
}
