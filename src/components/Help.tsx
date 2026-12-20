import { ArrowLeft, BookOpen, CloudUpload, Download, FolderOpen, LockKeyhole, ShieldCheck, Smartphone, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Panel } from './ui';

type HelpProps = {
  back: () => void;
  openSettings?: () => void;
  openRestore?: () => void;
};

function GuideHeading({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <h2 className="guide-heading"><span><Icon size={21} aria-hidden="true"/></span>{children}</h2>;
}

export default function Help({ back, openSettings, openRestore }: HelpProps) {
  return <div className="help-page">
    <button className="guide-back text-button" onClick={back}><ArrowLeft size={18}/> {openSettings ? 'Voltar para Mais' : 'Voltar ao login'}</button>
    <header className="page-heading"><div><h1>Como usar<span className="heading-dot">.</span></h1><p>Instale o Pocket Money Flow e mantenha seus registros protegidos.</p></div></header>

    <div className="guide-alert"><ShieldCheck size={25} aria-hidden="true"/><div><strong>Seus dados ficam no seu dispositivo.</strong><p>O perfil é local, não uma conta sincronizada na nuvem. Guardar uma cópia criptografada fora do navegador é a melhor forma de recuperar seus registros se algo acontecer.</p></div></div>

    <Panel className="guide-panel">
      <GuideHeading icon={Smartphone}>Instalar no celular</GuideHeading>
      <p>Você pode instalar o aplicativo pelo navegador, sem precisar da loja de apps. A primeira abertura precisa de internet.</p>
      <div className="guide-platforms">
        <div className="guide-platform">
          <h3>Android · Chrome</h3>
          <ol>
            <li>Abra o endereço do Pocket Money Flow no Chrome.</li>
            <li>Toque no menu de três pontos (⋮).</li>
            <li>Selecione <strong>Instalar e criar atalho</strong> ou <strong>Adicionar à tela inicial</strong>, conforme a versão do Chrome.</li>
            <li>Confirme a instalação e abra pelo novo ícone.</li>
          </ol>
          <a className="guide-link" href="https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=pt-BR" target="_blank" rel="noreferrer">Ajuda oficial do Chrome ↗</a>
        </div>
        <div className="guide-platform">
          <h3>iPhone · Safari</h3>
          <ol>
            <li>Abra o endereço do aplicativo no Safari.</li>
            <li>Toque em compartilhar (quadrado com seta para cima), diretamente ou pelo menu da página.</li>
            <li>Escolha <strong>Adicionar à Tela de Início</strong>.</li>
            <li>Se disponível, ative <strong>Abrir como App da Web</strong> e confirme em Adicionar.</li>
          </ol>
          <a className="guide-link" href="https://support.apple.com/pt-br/guide/iphone/iphea86e5236/ios" target="_blank" rel="noreferrer">Ajuda oficial da Apple ↗</a>
        </div>
      </div>
      <p className="guide-note"><strong>Recomendação:</strong> instale antes de criar seu perfil e use sempre o mesmo ícone. Se já tem registros no navegador, exporte um backup antes de instalar. Caso não apareçam no app instalado, restaure esse arquivo.</p>
    </Panel>

    <div className="guide-grid">
      <Panel className="guide-panel">
        <GuideHeading icon={Download}>Fazer backup</GuideHeading>
        <ol>
          <li>Entre no seu perfil e abra <strong>Mais → Backup e segurança</strong>.</li>
          <li>Toque em <strong>Exportar backup criptografado</strong>.</li>
          <li>Localize o arquivo <code>.json</code> nos downloads ou no app Arquivos.</li>
          <li>Guarde uma cópia fora do navegador, em um local seguro.</li>
        </ol>
        <div className="guide-storage"><CloudUpload size={23} aria-hidden="true"/><div><h3>Onde guardar</h3><p>No Android, você pode enviar o arquivo ao Google Drive. No iPhone, pode movê-lo para o iCloud Drive pelo app Arquivos. Outra opção é guardar em um computador. Confira se a cópia foi salva.</p></div></div>
        <p>O arquivo é criptografado e você precisará da senha usada no perfil para restaurá-lo.</p>
        <p className="guide-note"><strong>Faça uma cópia regularmente:</strong> de preferência após registrar suas finanças do dia. O backup na nuvem não é automático; você precisa salvar o arquivo externo ou enviá-lo manualmente quando houver uma integração disponível.</p>
        {openSettings && <button className="primary-button" onClick={openSettings}><Download size={18}/> Abrir configurações de backup</button>}
      </Panel>

      <Panel className="guide-panel">
        <GuideHeading icon={FolderOpen}>Restaurar ou trocar de celular</GuideHeading>
        <p>Se for usar outro celular ou navegador, leve o arquivo de backup mais recente para o novo dispositivo.</p>
        <ol>
          <li>Abra ou instale o Pocket Money Flow.</li>
          <li>Na tela de login, selecione <strong>Restaurar backup</strong>.</li>
          <li>Escolha o arquivo <code>.json</code> e digite a senha do backup.</li>
          <li>Toque em <strong>Restaurar perfil</strong> e confira seus registros.</li>
        </ol>
        {openRestore && <button className="primary-button" onClick={openRestore}><FolderOpen size={18}/> Ir para restauração</button>}
        <h3>Se já estiver conectado</h3>
        <p>Em Mais → Backup e segurança, use <strong>Restaurar arquivo de backup</strong>. Exporte os dados atuais antes: a restauração os substitui, não combina os registros.</p>
        <p className="guide-note">Os dados recuperados são uma cópia independente. Novos lançamentos não serão sincronizados entre aparelhos.</p>
      </Panel>
    </div>

    <Panel className="guide-panel">
      <GuideHeading icon={ShieldCheck}>Como evitar perder seus dados</GuideHeading>
      <ul className="guide-checklist">
        <li><LockKeyhole size={19} aria-hidden="true"/><span><strong>Guarde sua senha em segurança.</strong> Não existe recuperação da senha local; mesmo com o backup, não será possível recuperá-lo sem a senha correta.</span></li>
        <li><ShieldCheck size={19} aria-hidden="true"/><span><strong>Solicite armazenamento persistente.</strong> Em Mais → Backup e segurança, toque em Solicitar armazenamento persistente. O navegador pode recusar e isso não substitui o backup externo.</span></li>
        <li><TriangleAlert size={19} aria-hidden="true"/><span><strong>Não limpe os dados do site.</strong> Evite navegação anônima e exporte uma cópia antes de desinstalar o app, trocar de aparelho, limpar o armazenamento ou excluir o perfil.</span></li>
        <li><CloudUpload size={19} aria-hidden="true"/><span><strong>Não dependa apenas dos backups locais.</strong> O app guarda cópias dos últimos 7 dias de uso, criadas ou atualizadas ao entrar e salvar registros. Elas ficam no mesmo armazenamento que os dados originais.</span></li>
      </ul>
      <p className="guide-note">Sair do perfil não apaga seus registros. Atualizações normais do aplicativo não exigem limpar os dados do navegador.</p>
    </Panel>
    <Panel className="guide-panel">
      <GuideHeading icon={BookOpen}>Primeiros lançamentos</GuideHeading>
      <p>Use o botão <strong>+</strong> para registrar receitas e despesas, a página Cartões para acompanhar faturas e Relatórios para consultar os resultados. Na tela inicial, alterne para Motorista para lançar ganhos e custos de trabalho.</p>
    </Panel>
  </div>;
}
