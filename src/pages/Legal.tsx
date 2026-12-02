import { Link } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';

const UPDATED_AT = '1 de dezembro de 2026';

export function Termos() {
  return (
    <div className="container page-work stack legal-page">
      <Link to="/" className="inline-link type-label-md">
        <ArrowLeft size={16} aria-hidden /> Voltar ao início
      </Link>
      <article className="card legal-doc">
        <header className="stack-sm">
          <p className="type-label-sm muted">Documento legal · Atualizado em {UPDATED_AT}</p>
          <h1 className="type-headline-lg page-title">Termos de Serviço</h1>
          <p className="type-body-md muted">
            Estes Termos de Serviço regulam o acesso e o uso da plataforma <strong>ViajaJunto</strong>. Ao utilizar o site,
            você concorda com as condições descritas abaixo.
          </p>
        </header>

        <section>
          <h2 className="type-title-md">1. Sobre a plataforma</h2>
          <p className="type-body-md muted">
            O ViajaJunto oferece ferramentas para planejamento colaborativo de viagens, organização de roteiros,
            acompanhamento de orçamento em grupo, registro de histórico de destinos e compartilhamento de avaliações.
            Não realizamos intermediação direta de passagens aéreas, reservas de hospedagem ou pagamentos financeiros.
          </p>
        </section>

        <section>
          <h2 className="type-title-md">2. Conta e acesso</h2>
          <p className="type-body-md muted">
            Alguns recursos exigem autenticação via conta Google. Você é responsável por manter a segurança da sua conta
            e pelas atividades realizadas nela, incluindo o compartilhamento de códigos de convite com outros participantes
            das suas viagens.
          </p>
        </section>

        <section>
          <h2 className="type-title-md">3. Conteúdo e avaliações de usuários</h2>
          <p className="type-body-md muted">
            Ao publicar nomes de viagens, comentários, notas ou informações no roteiro, você declara que possui direito
            de compartilhar esse conteúdo e concorda em não publicar material ofensivo, ilegal, fraudulento ou que viole
            direitos de terceiros.
          </p>
        </section>

        <section>
          <h2 className="type-title-md">4. Disponibilidade e informações de terceiros</h2>
          <p className="type-body-md muted">
            Informações sobre destinos, atrações, câmbio, clima e estimativas de preço têm caráter informativo e podem
            sofrer alterações sem aviso prévio. Recomendamos sempre confirmar horários, valores e exigências oficiais antes
            de viajar.
          </p>
        </section>

        <section>
          <h2 className="type-title-md">5. Propriedade intelectual</h2>
          <p className="type-body-md muted">
            A marca, identidade visual, código-fonte, layout e elementos gráficos do ViajaJunto são protegidos pelas leis
            de propriedade intelectual aplicáveis e não podem ser reproduzidos comercialmente sem autorização prévia.
          </p>
        </section>

        <section>
          <h2 className="type-title-md">6. Alterações e contato</h2>
          <p className="type-body-md muted">
            Podemos atualizar estes termos periodicamente para refletir melhorias no serviço ou exigências legais. Em caso
            de dúvidas, entre em contato pelo e-mail <a href="mailto:contato@viajajunto.com.br">contato@viajajunto.com.br</a>.
          </p>
        </section>
      </article>
    </div>
  );
}

export function Privacidade() {
  return (
    <div className="container page-work stack legal-page">
      <Link to="/" className="inline-link type-label-md">
        <ArrowLeft size={16} aria-hidden /> Voltar ao início
      </Link>
      <article className="card legal-doc">
        <header className="stack-sm">
          <p className="type-label-sm muted">Documento legal · Atualizado em {UPDATED_AT}</p>
          <h1 className="type-headline-lg page-title">Política de Privacidade</h1>
          <p className="type-body-md muted">
            Sua privacidade é importante para o <strong>ViajaJunto</strong>. Esta política explica de forma simples quais
            dados coletamos e como eles são utilizados na plataforma.
          </p>
        </header>

        <section>
          <h2 className="type-title-md">1. Dados coletados</h2>
          <p className="type-body-md muted">
            Ao entrar com sua conta Google, recebemos nome, endereço de e-mail e foto de perfil para identificar você nas
            viagens. Também armazenamos as informações que você cadastra voluntariamente: viagens, destinos, atividades,
            orçamentos e avaliações.
          </p>
        </section>

        <section>
          <h2 className="type-title-md">2. Uso das informações</h2>
          <p className="type-body-md muted">
            Utilizamos seus dados exclusivamente para operar os recursos do ViajaJunto, como sincronizar roteiros com o
            seu grupo, montar seu mapa de países visitados, calcular selos de viagem e exibir avaliações feitas por você.
          </p>
        </section>

        <section>
          <h2 className="type-title-md">3. Compartilhamento</h2>
          <p className="type-body-md muted">
            Não vendemos nem alugamos seus dados pessoais. Informações de uma viagem ficam visíveis apenas para os
            participantes convidados por você, e avaliações públicas de destinos exibem seu nome e foto de perfil.
          </p>
        </section>

        <section>
          <h2 className="type-title-md">4. Seus direitos (LGPD)</h2>
          <p className="type-body-md muted">
            Você pode atualizar seu nome de exibição no perfil, remover viagens ou solicitar informações e exclusão dos
            seus dados pessoais a qualquer momento pelo e-mail{' '}
            <a href="mailto:contato@viajajunto.com.br">contato@viajajunto.com.br</a>.
          </p>
        </section>
      </article>
    </div>
  );
}
