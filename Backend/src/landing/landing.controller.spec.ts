import { INestApplication, RequestMethod } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ANDROID_DOWNLOAD_URL, APP_GUIDE_URL, IOS_DOWNLOAD_URL } from './landing.config';
import { LandingModule } from './landing.module';

describe('LandingController', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [LandingModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1', {
      exclude: [
        { path: '/', method: RequestMethod.GET },
        { path: 'landing-assets/:file', method: RequestMethod.GET },
      ],
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the HTML landing page at GET / with the configured GitHub and guide URLs', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);

    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('Timo');
    expect(res.text).toContain(ANDROID_DOWNLOAD_URL);
    expect(res.text).toContain(IOS_DOWNLOAD_URL);
    expect(res.text).toContain(APP_GUIDE_URL);
    expect(res.text).not.toContain('{{ANDROID_DOWNLOAD_URL}}');
    expect(res.text).not.toContain('{{IOS_DOWNLOAD_URL}}');
    expect(res.text).not.toContain('{{APP_GUIDE_URL}}');
  });

  it('serves allowed landing assets and rejects unknown files', async () => {
    const css = await request(app.getHttpServer()).get('/landing-assets/styles.css').expect(200);
    expect(css.headers['content-type']).toContain('text/css');

    const logo = await request(app.getHttpServer()).get('/landing-assets/logo.png').expect(200);
    expect(logo.headers['content-type']).toContain('image/png');

    await request(app.getHttpServer()).get('/landing-assets/secret.txt').expect(404);
  });
});
