import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { datesDuProjet } from './dates';
import {
  MISSIONS_CV_DEFAUT,
  missionsTropLongues,
  RESUME_CV_DEFAUT,
  resumesTropLongs,
} from './limite-resume';

const projectInclude = {
  technologies: {
    include: { technology: true },
  },
  collaborators: {
    orderBy: { sortOrder: 'asc' as const },
  },
};

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.project.findMany({
      include: projectInclude,
      orderBy: { sortOrder: 'asc' },
    });
  }

  async findOne(id: string) {
    const record = await this.prisma.project.findUnique({
      where: { id },
      include: projectInclude,
    });
    if (!record) throw new NotFoundException(`Project #${id} not found`);
    return record;
  }

  /** Refuse une description pour le CV ou des missions plus longues que
   *  les reglages du CV. */
  private async verifierLongueurs(dto: UpdateProjectDto) {
    const reglages = await this.prisma.siteSettings.findFirst({
      select: { cvResumeMax: true, cvMissionsMax: true },
    });
    const langue = (c: string) => (c.endsWith('En') ? 'anglais' : 'francais');
    const limiteResume = reglages?.cvResumeMax ?? RESUME_CV_DEFAUT;
    const resumes = resumesTropLongs(dto, limiteResume);
    if (resumes.length) {
      throw new BadRequestException(
        `La description pour le CV (${resumes.map(langue).join(', ')}) depasse ${limiteResume} caracteres, la limite reglee dans les reglages du CV.`,
      );
    }
    const limiteMissions = reglages?.cvMissionsMax ?? MISSIONS_CV_DEFAUT;
    const missions = missionsTropLongues(dto, limiteMissions);
    if (missions.length) {
      throw new BadRequestException(
        `Les missions (${missions.map(langue).join(', ')}) depassent ${limiteMissions} caracteres, la limite reglee dans les reglages du CV.`,
      );
    }
  }

  async create(dto: CreateProjectDto) {
    await this.verifierLongueurs(dto);
    const { technologyIds, collaborators, ...projectData } = dto;

    return this.prisma.project.create({
      data: {
        ...projectData,
        ...datesDuProjet(projectData),
        technologies: technologyIds?.length
          ? {
              create: technologyIds.map((technologyId) => ({ technologyId })),
            }
          : undefined,
        collaborators: collaborators?.length
          ? { create: collaborators }
          : undefined,
      },
      include: projectInclude,
    });
  }

  async update(id: string, dto: UpdateProjectDto) {
    await this.findOne(id);
    await this.verifierLongueurs(dto);

    const { technologyIds, collaborators, ...projectData } = dto;

    return this.prisma.$transaction(
      async (
        tx: Omit<
          PrismaClient,
          | '$connect'
          | '$disconnect'
          | '$on'
          | '$transaction'
          | '$use'
          | '$extends'
        >,
      ) => {
        if (technologyIds !== undefined) {
          await tx.projectTechnology.deleteMany({
            where: { projectId: id },
          });
        }

        if (collaborators !== undefined) {
          await tx.projectCollaborator.deleteMany({
            where: { projectId: id },
          });
        }

        return tx.project.update({
          where: { id },
          data: {
            ...projectData,
            ...datesDuProjet(projectData),
            technologies:
              technologyIds !== undefined
                ? {
                    create: technologyIds.map((technologyId) => ({
                      technologyId,
                    })),
                  }
                : undefined,
            collaborators:
              collaborators !== undefined
                ? { create: collaborators }
                : undefined,
          },
          include: projectInclude,
        });
      },
    );
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.project.delete({ where: { id } });
  }
}
