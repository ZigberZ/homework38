import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Board } from '@prisma/client';

@Injectable()
export class BoardsService {
  constructor(private prisma: PrismaService) {}

  async create(boardData: { title: string }): Promise<Board> {
    return this.prisma.board.create({
      data: boardData,
    });
  }

  async findAll(): Promise<Board[]> {
    return this.prisma.board.findMany();
  }

  async findOne(id: string): Promise<Board | null> {
    return this.prisma.board.findUnique({
      where: { id },
    });
  }
}
