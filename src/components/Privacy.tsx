import { ArrowLeft, ChartNoAxesCombined, FileText, ShieldCheck } from 'lucide-react';
import type { AccessAnalytics } from '../data/analytics';
import { Panel } from './ui';

export function AnalyticsPrompt({ analytics, openPrivacy }: { analytics: AccessAnalytics; openPrivacy: () => void }) {
  if (!analytics.configured || analytics.choice !== 'undecided') return null;
  return <section className="analytics-prompt" aria-label="Estatísticas opcionais">
    <div className="privacy-intro"><ChartNoAxesCombined size={23}/><div><h3>Quer ajudar a melhorar o app?</h3><p>Com sua permissão, enviamos apenas um identificador aleatório, o tipo de sistema operacional e os horários de acesso. Seus dados financeiros e sua senha não são enviados para estatísticas.</p></div></div>
    <div className="privacy-actions"><button className="secondary-button" onClick={() => analytics.choose(false)}>Não permitir</button><button className="primary-button" onClick={() => analytics.choose(true)}>Permitir estatísticas</button></div>
    <button className="text-button" onClick={openPrivacy}>Termos e política de privacidade</button>
    {analytics.error && <p role="alert" className="error">{analytics.error}</p>}
  </section>;
}

export default function Privacy({ analytics, back }: { analytics: AccessAnalytics; back: () => void }) {
  return <div className="help-page privacy-page">
    <button className="guide-back text-button" onClick={back}><ArrowLeft size={18}/> Voltar</button>
    <header className="page-heading"><div><h1>Privacidade e termos<span className="heading-dot">.</span></h1><p>Conheça como seus dados são tratados e escolha o que compartilhar.</p></div></header>
    <Panel className="guide-panel">
      <h2><ChartNoAxesCombined size={21}/> Estatísticas de acesso</h2>
      <p>O compartilhamento é opcional e vale para esta instalação ou navegador, não para o perfil financeiro. A decisão não afeta nenhuma funcionalidade.</p>
      <div className="guide-alert"><ShieldCheck size={22}/><div><strong>{!analytics.configured ? 'Monitoramento indisponível nesta versão' : analytics.choice === 'allowed' ? 'Compartilhamento permitido' : analytics.choice === 'denied' ? 'Compartilhamento desativado' : 'Nenhuma permissão concedida'}</strong><p>{analytics.choice === 'allowed' && analytics.configured ? 'Enquanto esta janela estiver visível e conectada, o app pode enviar um sinal aproximadamente a cada minuto.' : 'Nenhum novo registro de atividade será enviado sem sua autorização.'}</p></div></div>
      {analytics.configured && <div className="privacy-actions"><button className="secondary-button" disabled={analytics.choice === 'denied' && !analytics.error} onClick={() => analytics.choose(false)}>Não permitir</button><button className="primary-button" disabled={analytics.choice === 'allowed'} onClick={() => analytics.choose(true)}>Permitir estatísticas</button></div>}
      {analytics.pendingDeletion && <p role="status" className="guide-note">A exclusão do registro anterior está pendente. Mantenha o app aberto com internet para concluir a solicitação.</p>}
      {analytics.error && <p role="alert" className="error">{analytics.error}</p>}
      <p>Você pode alterar sua decisão a qualquer momento. Ao desativar, o envio de atividade é interrompido e o app solicita a exclusão do registro associado, quando houver conexão.</p>
    </Panel>
    <Panel className="guide-panel">
      <h2><ShieldCheck size={22}/> Política de privacidade</h2>
      <h3>Dados financeiros e perfil</h3>
      <p>Seu nome de perfil, senha local, receitas, despesas, cartões e registros do motorista ficam no dispositivo. O cofre financeiro é criptografado. O Pocket Money Flow não envia esses registros a um servidor próprio nem os associa às estatísticas de acesso.</p>
      <h3>Estatísticas opcionais</h3>
      <p>Somente após sua autorização e se a integração estiver disponível, o aplicativo utiliza o Supabase para registrar um identificador aleatório desta instalação, a categoria do sistema operacional (Android, iOS, Windows, macOS, Linux ou outros) e os horários do primeiro e do último acesso. O identificador é pseudônimo e não é o ID do aparelho, nome, e-mail, localização ou identificador do perfil. Não coletamos o histórico detalhado de suas ações ou dados financeiros para essa finalidade.</p>
      <p>Usamos esses registros para estimar instalações e atividade do projeto. O painel administrativo é restrito ao responsável pelo Pocket Money Flow. Os registros ficam por até 90 dias após o último acesso, sujeitos à rotina diária de exclusão. Ao revogar, mantemos temporariamente apenas um identificador técnico de bloqueio por até 90 dias, para impedir que sinais atrasados recriem o registro.</p>
      <h3>Serviços externos e backups</h3>
      <p>O GitHub Pages hospeda os arquivos do app. A infraestrutura de hospedagem e, quando autorizado, o Supabase podem registrar dados técnicos de conexão, como endereço IP, para a operação e segurança do serviço. Esses dados não fazem parte do painel de estatísticas. O envio manual de backups para Google Drive ou iCloud Drive, ou uma integração de backup quando configurada e autorizada, segue as políticas desses serviços. Arquivos exportados são criptografados.</p>
      <h3>Seus controles e contato</h3>
      <p>Você pode exportar, restaurar ou excluir o perfil local em Mais, mudar a permissão de estatísticas nesta página e solicitar esclarecimentos sobre privacidade pelo e-mail <a href="mailto:wirlly.silva@icloud.com">wirlly.silva@icloud.com</a>. Não envie sua senha, chaves ou arquivos financeiros por e-mail. Não vendemos suas informações.</p>
    </Panel>
    <Panel className="guide-panel">
      <h2><FileText size={22}/> Termos de uso</h2>
      <p>O Pocket Money Flow é uma ferramenta gratuita de organização pessoal e de trabalho de motorista. As contribuições via Pix são voluntárias e não desbloqueiam funcionalidades.</p>
      <p>O aplicativo registra e apresenta valores informados pelo usuário, sem movimentar dinheiro em seu nome. Os dados não substituem extratos bancários, registros oficiais ou orientação profissional.</p>
      <p>O aplicativo depende do armazenamento do navegador. Guarde sua senha e exporte backups externos regularmente; não existe recuperação de senha local pelo responsável pelo projeto. A disponibilidade do aplicativo, das integrações e das atualizações pode variar. O projeto está em desenvolvimento e eventuais falhas podem ser informadas ao responsável. Estes termos não afastam direitos garantidos pela legislação aplicável.</p>
    </Panel>
  </div>;
}
