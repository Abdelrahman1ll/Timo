import { HelpCircle } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';
import { api } from '../../../shared/api/api';
import { env } from '../../../shared/config/env';
import { formatDate, toLocalDate, toLocalTime } from '../../../shared/domain/dates';
import { space } from '../../../shared/theme/tokens';
import { AppText, Button, IconButton } from '../../../shared/ui/controls';
import { Notice, Sheet } from '../../../shared/ui/feedback';
import { Card, ListItem, Row, Screen, Section } from '../../../shared/ui/layout';

const STEP_KEYS = ['step1', 'step2', 'step3'] as const;

export function AiConnectScreen() {
  const { t, i18n } = useTranslation('aiConnect');
  const [helpOpen, setHelpOpen] = useState(false);
  const [undoError, setUndoError] = useState(false);
  const { data, isLoading, isError, refetch } = api.useMcpConnectionQuery();
  const [setMcpEnabled, { isLoading: toggling }] = api.useSetMcpEnabledMutation();
  const [disconnectMcp, { isLoading: disconnecting }] = api.useDisconnectMcpMutation();
  const actionsQuery = api.useMcpActionsQuery();
  const actions = Array.isArray(actionsQuery.data) ? actionsQuery.data : [];
  const [undoAction, { isLoading: undoing }] = api.useUndoMcpActionMutation();
  const mcpUrl = data ? `${env.apiUrl}${data.endpoint}?token=${data.token}` : '';

  const when = (iso: string) => {
    const d = new Date(iso);
    return `${formatDate(toLocalDate(d), i18n.language, { day: 'numeric', month: 'short' })} ${toLocalTime(d)}`;
  };

  const handleUndo = async (id: string) => {
    setUndoError(false);
    try {
      await undoAction(id).unwrap();
    } catch {
      setUndoError(true);
    }
  };

  return (
    <Screen
      testID="ai-connect-screen"
      title={t('title')}
      subtitle={t('subtitle')}
      back
      action={<IconButton icon={HelpCircle} label={t('howToTitle')} onPress={() => setHelpOpen(true)} testID="ai-help" />}
    >
      <Section title={t('linkLabel')}>
        {isError ? (
          <Notice tone="coral" message={t('failed')} actionLabel={t('refresh')} onAction={() => void refetch()} />
        ) : (
          <Card>
            {data ? (
              <Row style={{ justifyContent: 'space-between' }}>
                <AppText variant="heading">
                  {data.clientName ? t('connectedTo', { name: data.clientName }) : t('notConnected')}
                </AppText>
                {data.clientName ? (
                  <AppText variant="label" tone={data.isEnabled ? 'teal' : 'coral'}>
                    {data.isEnabled ? t('active') : t('paused')}
                  </AppText>
                ) : null}
              </Row>
            ) : null}
            <AppText selectable variant="caption" tone="muted" testID="mcp-url">
              {isLoading || !mcpUrl ? t('loading') : mcpUrl}
            </AppText>
            {mcpUrl ? (
              <View style={{ gap: space.sm }}>
                <Button label={t('share')} onPress={() => void Share.share({ message: mcpUrl })} testID="mcp-share" />
                {data?.clientName ? (
                  <Row style={{ gap: space.sm }}>
                    <View style={{ flex: 1 }}>
                      <Button
                        kind="secondary"
                        label={data.isEnabled ? t('pause') : t('resume')}
                        loading={toggling}
                        onPress={() => void setMcpEnabled(!data.isEnabled)}
                        testID="mcp-toggle"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button
                        kind="danger"
                        label={t('disconnect')}
                        loading={disconnecting}
                        onPress={() => void disconnectMcp()}
                        testID="mcp-disconnect"
                      />
                    </View>
                  </Row>
                ) : null}
              </View>
            ) : null}
          </Card>
        )}
      </Section>

      <Section title={t('actionsTitle')}>
        <AppText variant="caption" tone="muted">
          {t('actionsHint')}
        </AppText>
        {undoError ? <Notice tone="coral" message={t('undoFailed')} /> : null}
        {!actions.length ? (
          <AppText tone="muted">{t('noActions')}</AppText>
        ) : (
          actions.map((item) => (
            <ListItem
              key={item.id}
              title={item.summary}
              subtitle={`${t(`tool_${item.toolName}`)} · ${when(item.createdAt)}`}
              trailing={
                item.revertedAt ? (
                  <AppText variant="label" tone="teal">
                    {t('reverted')}
                  </AppText>
                ) : (
                  <Button kind="secondary" label={t('undo')} loading={undoing} onPress={() => void handleUndo(item.id)} testID={`undo-${item.id}`} />
                )
              }
            />
          ))
        )}
      </Section>

      <Sheet visible={helpOpen} onClose={() => setHelpOpen(false)} title={t('howToTitle')}>
        <View style={{ gap: space.md }}>
          {STEP_KEYS.map((key) => (
            <AppText key={key}>{t(key)}</AppText>
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}
