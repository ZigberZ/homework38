import { Controller, Post, Patch, Delete, UseGuards, Body, Param, Req } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('tasks')
export class TasksController {
  constructor(private tasksService: TasksService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Body() createTaskDto: { title: string; boardId: string; userId?: string }, @Req() req) {
    return this.tasksService.create(
      { title: createTaskDto.title, boardId: createTaskDto.boardId },
      req.user.id
    );
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  async update(@Param('id') id: string, @Body() updateTaskDto: { title?: string }, @Req() req) {
    return this.tasksService.update(id, updateTaskDto, req.user.id, req.user.role);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  async remove(@Param('id') id: string, @Req() req) {
    return this.tasksService.remove(id, req.user.id, req.user.role);
  }
}
