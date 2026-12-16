const fs = require('fs');
const path = require('path');
const request = require('supertest');

/**
 * Timmy I. Timmykins' Emporium: the in-world catalogue behind the sponsor button on Ollie's scanner.
 */
describe("Timmy I. Timmykins' Emporium", () => {
  const html = fs.readFileSync(path.join(__dirname, 'public', 'timmykins-emporium.html'), 'utf8');
  let app;
  const originalEnv = { ...process.env };

  beforeAll(() => {
    jest.resetModules();
    process.env.ADMIN_PASSWORD = 'admin_test_password';
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    app = require('./server');
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('is live in Phase 1 at its clean URL', async () => {
    const res = await request(app).get('/timmykins-emporium');
    expect(res.status).toBe(200);
    expect(res.text).toContain("Timmy I. Timmykins' Emporium");
  });

  it("is linked from the sponsor button on Ollie's scanner", () => {
    const scanner = fs.readFileSync(
      path.join(__dirname, 'public', 'ollies-radio-scanner.html'),
      'utf8'
    );
    expect(scanner).toMatch(/<a href="timmykins-emporium" class="tacky-ad">/);
    expect(scanner).not.toMatch(/href="#" class="tacky-ad"/);
  });

  it('stays out of search engines like the other ARG pages', () => {
    expect(html).toMatch(/<meta name="robots" content="noindex" \/>/);
  });

  it('does not give away the pages 8-9 receipt puzzle (prices are never the release years)', () => {
    ['1992', '1997', '2010'].forEach((year) => {
      expect(html).not.toContain(year);
    });
  });

  it('keeps out-of-character text off the page', () => {
    expect(html).not.toMatch(/placeholder|TODO|lorem ipsum/i);
  });
});
