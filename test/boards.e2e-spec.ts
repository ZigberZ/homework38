import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';

describe('BoardsController (e2e)', () => {
  let app: any;
  let prisma: PrismaService;
  let userToken: string;
  let adminToken: string;
  let userEmail = 'user@test.com';
  let adminEmail = 'admin@test.com';
  let createdBoardId: string;
  let createdTaskId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.use(cookieParser());
    await app.init();
    prisma = moduleFixture.get<PrismaService>(PrismaService);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: userEmail, password: 'password123' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: adminEmail, password: 'password123' })
      .expect(201);

    await prisma.user.update({
      where: { email: adminEmail },
      data: { role: 'ADMIN' },
    });

    const userLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: userEmail, password: 'password123' })
      .expect(200);

    const adminLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: adminEmail, password: 'password123' })
      .expect(200);

    userToken = userLogin.body.accessToken || userLogin.body.token;
    adminToken = adminLogin.body.accessToken || adminLogin.body.token;
  });

  afterAll(async () => {
    await prisma.task.deleteMany({
      where: { board: { title: { in: ['Тестовая доска'] } } },
    });
    await prisma.board.deleteMany({
      where: { title: { in: ['Тестовая доска'] } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [userEmail, adminEmail] } },
    });
    await app.close();
  });

  describe('Критерий 1: Миграция выполнена — в БД есть колонка role у таблицы users', () => {
    it('должна быть колонка role в таблице users', async () => {
      // Arrange
      // Act
      const user = await prisma.user.findUnique({
        where: { email: adminEmail },
        select: { role: true },
      });
      // Assert
      expect(user).toBeDefined();
      expect(user.role).toBe('ADMIN');
    });
  });

  describe('Критерий 2: POST /auth/login и POST /auth/register работают БЕЗ токена', () => {
    it('POST /auth/register должен вернуть 201 без токена', async () => {
      // Arrange
      const testEmail = 'newuser@test.com';
      // Act
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: testEmail, password: 'password123' });
      // Assert
      expect(response.status).toBe(201);
      await prisma.user.delete({ where: { email: testEmail } });
    });

    it('POST /auth/login должен вернуть 200 без токена', async () => {
      // Arrange
      // Act
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: userEmail, password: 'password123' });
      // Assert
      expect(response.status).toBe(200);
    });
  });

  describe('Критерий 3: GET /boards без токена → 401 Unauthorized', () => {
    it('GET /boards без токена должен вернуть 401', async () => {
      // Arrange
      // Act
      // Assert
      await request(app.getHttpServer())
        .get('/boards')
        .expect(401);
    });
  });

  describe('Критерий 4: GET /boards с токеном USER → 200 OK', () => {
    it('GET /boards с токеном USER должен вернуть 200', async () => {
      // Arrange
      // Act
      // Assert
      await request(app.getHttpServer())
        .get('/boards')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
    });
  });

  describe('Критерий 5: POST /boards с токеном USER → 403 Forbidden', () => {
    it('POST /boards с токеном USER должен вернуть 403', async () => {
      // Arrange
      const boardData = { title: 'Тестовая доска' };
      // Act
      // Assert
      await request(app.getHttpServer())
        .post('/boards')
        .set('Authorization', `Bearer ${userToken}`)
        .send(boardData)
        .expect(403);
    });
  });

  describe('Критерий 6: POST /boards с токеном ADMIN → 201 Created', () => {
    it('POST /boards с токеном ADMIN должен вернуть 201', async () => {
      // Arrange
      const boardData = { title: 'Тестовая доска' };
      // Act
      const res = await request(app.getHttpServer())
        .post('/boards')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(boardData)
        .expect(201);
      // Assert
      expect(res.body.id).toBeDefined();
      expect(res.body.title).toBe(boardData.title);
      createdBoardId = res.body.id;
    });
  });

  describe('Критерий 7: POST /tasks НЕ принимает userId в теле — берёт из токена автоматически', () => {
    it('POST /tasks должен игнорировать userId в теле и брать из токена', async () => {
      // Arrange
      const taskData = {
        title: 'Тестовая задача',
        boardId: createdBoardId,
        userId: 'should-be-ignored',
      };
      // Act
      const res = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', `Bearer ${userToken}`)
        .send(taskData)
        .expect(201);
      // Assert
      expect(res.body.id).toBeDefined();
      expect(res.body.userId).not.toBe('should-be-ignored');
      createdTaskId = res.body.id;
    });
  });

  describe('Критерий 8: PATCH /tasks/:id своей задачи → 200 OK', () => {
    it('PATCH /tasks/:id своей задачи должен вернуть 200', async () => {
      // Arrange
      const updateData = { title: 'Обновленная задача' };
      // Act
      const res = await request(app.getHttpServer())
        .patch(`/tasks/${createdTaskId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(updateData)
        .expect(200);
      // Assert
      expect(res.body.title).toBe(updateData.title);
    });
  });

  describe('Критерий 9: PATCH /tasks/:id чужой задачи (не ADMIN) → 403 Forbidden', () => {
    it('PATCH /tasks/:id чужой задачи от имени USER должен вернуть 403', async () => {
      // Arrange
      const adminTask = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Задача админа',
          boardId: createdBoardId,
        })
        .expect(201);

      const updateData = { title: 'Попытка изменения чужой задачи' };
      // Act
      // Assert
      await request(app.getHttpServer())
        .patch(`/tasks/${adminTask.body.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(updateData)
        .expect(403);
    });
  });

  describe('Критерий 10: DELETE /tasks/:id чужой задачи от имени ADMIN → 200 OK', () => {
    it('DELETE /tasks/:id чужой задачи от имени ADMIN должен вернуть 200', async () => {
      // Arrange
      const userTask = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          title: 'Задача пользователя',
          boardId: createdBoardId,
        })
        .expect(201);

      // Act
      // Assert
      await request(app.getHttpServer())
        .delete(`/tasks/${userTask.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    });
  });

  describe('Бонус: GET /users/me', () => {
    it('GET /users/me без токена должен вернуть 401', async () => {
      // Arrange
      // Act
      // Assert
      await request(app.getHttpServer())
        .get('/users/me')
        .expect(401);
    });

    it('GET /users/me с токеном USER должен вернуть 200 и содержать поле id', async () => {
      // Arrange
      // Act
      const res = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      // Assert
      expect(res.body.id).toBeDefined();
      expect(res.body.email).toBe(userEmail);
    });

    it('GET /users/me не должен содержать поле password в ответе', async () => {
      // Arrange
      // Act
      const res = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      // Assert
      expect(res.body.password).toBeUndefined();
    });

    it('GET /users/me должен содержать массив tasks пользователя', async () => {
      // Arrange
      // Act
      const res = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      // Assert
      expect(res.body.tasks).toBeDefined();
      expect(Array.isArray(res.body.tasks)).toBe(true);
    });
  });
});
