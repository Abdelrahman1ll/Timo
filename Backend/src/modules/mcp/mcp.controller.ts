import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { CurrentUser, Public, type AuthUser } from '../../common/auth';
import { McpService } from './mcp.service';

const originOf = (req: Request) => {
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost';
  return `${proto}://${host}`;
};

const resourceMetadata = (base: string) => ({ resource: base, authorization_servers: [base], bearer_methods_supported: ['header'] });

const serverMetadata = (base: string) => ({
  issuer: base,
  authorization_endpoint: `${base}/oauth/authorize`,
  token_endpoint: `${base}/oauth/token`,
  registration_endpoint: `${base}/oauth/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256', 'plain'],
  token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
});

/** MCP clients look for these at the root of the host, with the server's path after the well-known name. */
@Controller('.well-known')
export class McpDiscoveryController {
  @Public()
  @Get('oauth-protected-resource/api/v1/mcp')
  protectedResource(@Req() req: Request) {
    return resourceMetadata(`${originOf(req)}/api/v1/mcp`);
  }

  @Public()
  @Get('oauth-authorization-server/api/v1/mcp')
  authServer(@Req() req: Request) {
    return serverMetadata(`${originOf(req)}/api/v1/mcp`);
  }
}

@Controller('mcp')
export class McpController {
  constructor(private readonly mcp: McpService) {}

  private renderLogin(params: {
    clientId: string;
    redirectUri: string;
    state: string;
    codeChallenge: string;
    codeChallengeMethod: string;
    error?: string;
  }) {
    const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const errHtml = params.error ? `<div class="err">${esc(params.error)}</div>` : '';
    return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>تسجيل الدخول - Timo AI</title>
<style>
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0B1220; color: #F1F5F9; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 16px; }
  .card { width: 100%; max-width: 380px; background: #111A2E; border: 1px solid #243352; border-radius: 20px; padding: 24px; box-sizing: border-box; }
  h1 { margin: 0 0 8px; font-size: 20px; }
  p { margin: 0 0 20px; color: #94A3B8; font-size: 14px; line-height: 1.5; }
  label { display: block; font-size: 13px; color: #94A3B8; margin-bottom: 6px; }
  input[type=email], input[type=password] { width: 100%; box-sizing: border-box; padding: 12px 14px; border-radius: 12px; border: 1px solid #243352; background: #0B1220; color: #F1F5F9; font-size: 15px; margin-bottom: 14px; }
  button { width: 100%; padding: 13px; border-radius: 12px; border: 0; background: #2563EB; color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; }
  .err { background: rgba(220,38,38,0.16); border: 1px solid #DC2626; color: #FCA5A5; padding: 10px 12px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; }
</style>
</head>
<body>
  <div class="card">
    <h1>ربط Timo بالذكاء الاصطناعي</h1>
    <p>سجّل دخولك بحسابك في تيمو للسماح للذكاء الاصطناعي بإدارة مهامك ووقت الشاشة والتطبيقات.</p>
    <p>هيتبعت الإذن إلى: <b dir="ltr">${esc(params.redirectUri.split(/[?#]/)[0])}</b></p>
    ${errHtml}
    <form method="POST" action="/api/v1/mcp/oauth/authorize">
      <input type="hidden" name="client_id" value="${esc(params.clientId)}" />
      <input type="hidden" name="redirect_uri" value="${esc(params.redirectUri)}" />
      <input type="hidden" name="state" value="${esc(params.state)}" />
      <input type="hidden" name="code_challenge" value="${esc(params.codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${esc(params.codeChallengeMethod)}" />
      <label>البريد الإلكتروني</label>
      <input type="email" name="email" required autocomplete="email" placeholder="name@example.com" />
      <label>كلمة المرور</label>
      <input type="password" name="password" required autocomplete="current-password" />
      <button type="submit">تسجيل الدخول والربط</button>
    </form>
  </div>
</body>
</html>`;
  }

  @Get('connection')
  connection(@CurrentUser() user: AuthUser) {
    return this.mcp.getConnectionInfo(user.id);
  }

  @Patch('connection')
  setEnabled(@CurrentUser() user: AuthUser, @Body() body: { isEnabled: boolean }) {
    return this.mcp.setEnabled(user.id, Boolean(body?.isEnabled));
  }

  @Post('disconnect')
  disconnect(@CurrentUser() user: AuthUser) {
    return this.mcp.disconnect(user.id);
  }

  @Get('actions')
  actions(@CurrentUser() user: AuthUser) {
    return this.mcp.listActions(user.id);
  }

  @Post('actions/:id/undo')
  undo(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.mcp.undoAction(user, id);
  }

  @Public()
  @Get('.well-known/oauth-protected-resource')
  protectedResource(@Req() req: Request) {
    return resourceMetadata(`${originOf(req)}/api/v1/mcp`);
  }

  @Public()
  @Get('.well-known/oauth-authorization-server')
  authServer(@Req() req: Request) {
    return serverMetadata(`${originOf(req)}/api/v1/mcp`);
  }

  @Public()
  @Post('oauth/register')
  @HttpCode(201)
  registerClient(@Req() req: Request) {
    const body = (req.body ?? {}) as { redirect_uris?: string[]; client_name?: string };
    return {
      client_id: `timo-${randomUUID()}`,
      client_name: body.client_name ?? 'AI Client',
      redirect_uris: Array.isArray(body.redirect_uris) ? body.redirect_uris : [],
      token_endpoint_auth_method: 'none',
    };
  }

  @Public()
  @Get('oauth/authorize')
  authorizeForm(@Query() q: Record<string, string>, @Res() res: Response) {
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'unsafe-inline'");
    res.type('html').send(
      this.renderLogin({
        clientId: q.client_id ?? '',
        redirectUri: q.redirect_uri ?? '',
        state: q.state ?? '',
        codeChallenge: q.code_challenge ?? '',
        codeChallengeMethod: q.code_challenge_method ?? '',
      }),
    );
  }

  @Public()
  @Post('oauth/authorize')
  async authorizeSubmit(@Req() req: Request, @Res() res: Response) {
    const body = (req.body ?? {}) as Record<string, string>;
    const redirectUri = body.redirect_uri ?? '';
    const state = body.state ?? '';
    const clientId = body.client_id ?? '';
    const codeChallenge = body.code_challenge ?? '';
    const codeChallengeMethod = body.code_challenge_method ?? '';

    const userId = await this.mcp.authenticateUser(body.email ?? '', body.password ?? '');
    if (!userId) {
      res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'unsafe-inline'");
      return res.status(401).type('html').send(
        this.renderLogin({
          clientId,
          redirectUri,
          state,
          codeChallenge,
          codeChallengeMethod,
          error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
        }),
      );
    }

    const code = this.mcp.issueAuthCode({
      userId,
      clientId,
      redirectUri,
      codeChallenge: codeChallenge || undefined,
      codeChallengeMethod: codeChallengeMethod || undefined,
    });
    const target = new URL(redirectUri);
    target.searchParams.set('code', code);
    if (state) target.searchParams.set('state', state);
    return res.redirect(302, target.toString());
  }

  @Public()
  @Post('oauth/token')
  @HttpCode(200)
  exchangeToken(@Req() req: Request) {
    const body = (req.body ?? {}) as Record<string, string>;
    return this.mcp.exchangeAuthCode({
      code: body.code ?? '',
      redirectUri: body.redirect_uri,
      codeVerifier: body.code_verifier,
    });
  }

  @Public()
  @Get()
  info() {
    return { name: 'timo-mcp', version: '1.0.0', transport: 'http' };
  }

  @Public()
  @Post()
  @HttpCode(200)
  async handle(
    @Req() req: Request,
    @Query('token') queryToken: string | undefined,
    @Headers('authorization') authHeader: string | undefined,
    @Body() body: { jsonrpc?: string; id?: string | number | null; method: string; params?: Record<string, unknown> },
    @Res() res: Response,
  ) {
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const rawToken = queryToken || bearer || '';
    let user: AuthUser;
    try {
      user = await this.mcp.verifyToken(rawToken);
    } catch {
      const resourceMetadata = `${originOf(req)}/api/v1/mcp/.well-known/oauth-protected-resource`;
      res.setHeader('WWW-Authenticate', `Bearer resource_metadata="${resourceMetadata}"`);
      return res.status(401).json({ error: 'unauthorized' });
    }
    const reply = await this.mcp.handleRpc(user, body);
    if (!reply) return res.status(202).send();
    return res.json(reply);
  }
}
