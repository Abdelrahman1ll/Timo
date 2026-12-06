import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, Public, type AuthUser } from '../../common/auth';
import { McpService } from './mcp.service';

@Controller('mcp')
export class McpController {
  constructor(private readonly mcp: McpService) {}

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
  @Get()
  info() {
    return { name: 'timo-mcp', version: '1.0.0', transport: 'http' };
  }

  @Public()
  @Post()
  @HttpCode(200)
  async handle(
    @Query('token') queryToken: string | undefined,
    @Headers('authorization') authHeader: string | undefined,
    @Body() body: { jsonrpc?: string; id?: string | number | null; method: string; params?: Record<string, unknown> },
    @Res() res: Response,
  ) {
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const user = await this.mcp.verifyToken(queryToken || bearer || '');
    const reply = await this.mcp.handleRpc(user, body);
    if (!reply) return res.status(202).send();
    return res.json(reply);
  }
}
