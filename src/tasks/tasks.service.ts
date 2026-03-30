import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Task } from '@prisma/client';

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  async create(taskData: { title: string; boardId: string }, userId: string): Promise<Task> {
    return this.prisma.task.create({
      data: {
        ...taskData,
        userId,
      },
    });
  }

  async update(id: string, taskData: { title?: string }, userId: string, userRole: string): Promise<Task> {
    const task = await this.prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      throw new ForbiddenException('Task not found');
    }

    if (task.userId !== userId && userRole !== 'ADMIN') {
      throw new ForbiddenException('You can only update your own tasks');
    }

    return this.prisma.task.update({
      where: { id },
      data: taskData,
    });
  }

  async remove(id: string, userId: string, userRole: string): Promise<Task> {
    const task = await this.prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      throw new ForbiddenException('Task not found');
    }

    if (task.userId !== userId && userRole !== 'ADMIN') {
      throw new ForbiddenException('You can only delete your own tasks');
    }

    return this.prisma.task.delete({
      where: { id },
    });
  }
}
