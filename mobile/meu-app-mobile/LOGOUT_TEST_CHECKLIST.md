# Checklist de Testes — Logout do Usuário

**Projeto**: ConectaFácil Mobile  
**Versão**: 1.0  
**Data de Teste**: ___/___/______  
**Testador**: _________________________

---

## ✅ Testes Funcionais

### Teste T1: Logout de Candidato
**Objetivo**: Validar logout completo de conta de candidato

- [ ] **Pré-condição**: Estar logado com conta de candidato
- [ ] **Passo 1**: Navegar para a aba "Perfil" (ícone de pessoa no menu inferior)
- [ ] **Passo 2**: Clicar no botão "Sair da conta"
- [ ] **Passo 3**: Uma caixa de diálogo deve aparecer com:
  - [ ] Título: "Sair da conta?"
  - [ ] Mensagem: "Tem certeza de que deseja encerrar sua sessão?..."
  - [ ] Botão "Cancelar"
  - [ ] Botão "Sair da conta" (vermelho/destruidor)
- [ ] **Passo 4**: Clicar em "Sair da conta"
- [ ] **Passo 5**: Verificar que:
  - [ ] Botão fica desabilitado (cinzento, opacidade reduzida)
  - [ ] Nenhuma interação é possível no botão
  - [ ] Aguardar redirecionamento (máx 2 segundos)
  - [ ] App redireciona para tela de login (index.js)
  - [ ] Nenhuma tela privada é acessível
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

### Teste T2: Logout de Recrutador
**Objetivo**: Validar logout completo de conta de recrutador

- [ ] **Pré-condição**: Estar logado com conta de recrutador/empresa
- [ ] **Passo 1**: Navegar para a aba "Perfil"
- [ ] **Passo 2**: Clicar no botão "Sair da conta"
- [ ] **Passo 3**: Confirmar logout no alert
- [ ] **Passo 4**: Verificar que:
  - [ ] Menu inferior mostra apenas ícones (sem rótulos de texto)
  - [ ] Redirecionamento acontece
  - [ ] Tela de login é exibida
  - [ ] Dados de empresa/recrutador foram limpos
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

### Teste T3: Cancelamento do Logout
**Objetivo**: Validar que clicar "Cancelar" não faz logout

- [ ] **Pré-condição**: Estar logado
- [ ] **Passo 1**: Navegar para "Perfil" → "Sair da conta"
- [ ] **Passo 2**: Alert aparece
- [ ] **Passo 3**: Clicar em "Cancelar"
- [ ] **Passo 4**: Verificar que:
  - [ ] Alert desaparece
  - [ ] Usuário continua na tela de Perfil
  - [ ] Dados do usuário permanecem visíveis
  - [ ] Pode navegar normalmente
  - [ ] Botão "Sair da conta" funciona novamente
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

## 🔐 Testes de Segurança

### Teste T4: Limpeza de Dados de Sessão
**Objetivo**: Validar que todos os dados anteriores são removidos

- [ ] **Pré-condição**: Candidato logado com vários dados (documentos, vagas salvas, etc)
- [ ] **Passo 1**: Visualizar algumas informações (perfil, documentos, etc)
- [ ] **Passo 2**: Fazer logout
- [ ] **Passo 3**: Fazer login com outra conta (recrutador)
- [ ] **Passo 4**: Verificar que:
  - [ ] Nenhum dado do candidato anterior aparece
  - [ ] Dados do recrutador carregam corretamente
  - [ ] Nome correto é exibido
  - [ ] Email correto é exibido
  - [ ] Avatar/foto correta é exibida
- [ ] **Passo 5**: Logout e login novamente com candidato original
- [ ] **Passo 6**: Verificar que:
  - [ ] Dados do candidato voltam ao normal
  - [ ] Nenhum dado de recrutador está presente
  - [ ] Histórico/cache está correto
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

### Teste T5: Impossibilidade de Voltar Após Logout
**Objetivo**: Validar que botão voltar não permite retornar às telas privadas

- [ ] **Pré-condição**: Estar logado e ter navegado por várias telas
- [ ] **Passo 1**: Logout
- [ ] **Passo 2**: Aguardar redirecionamento para login
- [ ] **Passo 3**: Pressionar botão voltar (back button) do device
- [ ] **Passo 4**: Verificar que:
  - [ ] Não consegue acessar telas privadas (tabs)
  - [ ] Continua na tela de login
  - [ ] Nenhum erro é exibido
  - [ ] App continua responsivo
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

## 🌐 Testes de Conectividade

### Teste T6: Logout com Backend Offline
**Objetivo**: Validar que logout funciona mesmo sem conexão com servidor

- [ ] **Pré-condição**: Estar logado
- [ ] **Passo 1**: Desligar WiFi/dados (ou parar backend se tiver acesso)
- [ ] **Passo 2**: Clicar "Sair da conta" → Confirmar
- [ ] **Passo 3**: Verificar que:
  - [ ] Logout local ainda funciona
  - [ ] Token é removido do device
  - [ ] App redireciona para login (sem erro exibido)
  - [ ] Nenhuma requisição fica pendente indefinidamente
  - [ ] Não há timeout excessivo
- [ ] **Passo 4**: Ligar internet novamente
- [ ] **Passo 5**: Fazer login e verificar que funciona normalmente
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

## 📱 Testes de UX

### Teste T7: Cliques Repetidos Durante Logout
**Objetivo**: Validar que botão desabilitado previne logout duplicado

- [ ] **Pré-condição**: Estar logado
- [ ] **Passo 1**: Clicar "Sair da conta"
- [ ] **Passo 2**: Confirmar logout
- [ ] **Passo 3**: IMEDIATAMENTE (antes de sair), tentar clicar "Sair da conta" novamente (rápido)
- [ ] **Passo 4**: Verificar que:
  - [ ] Nenhuma ação ocorre (botão não responde)
  - [ ] Logout acontece apenas uma vez
  - [ ] Redirecionamento acontece normalmente
  - [ ] Nenhuma lógica duplicada executa
  - [ ] Sem erros no console
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

### Teste T8: Visual do Botão Desabilitado
**Objetivo**: Validar que feedback visual é claro durante logout

- [ ] **Pré-condição**: Estar na tela de Perfil
- [ ] **Passo 1**: Clicar "Sair da conta"
- [ ] **Passo 2**: Confirmar logout
- [ ] **Passo 3**: IMEDIATAMENTE, observar o botão
- [ ] **Passo 4**: Verificar que:
  - [ ] Botão fica com opacidade reduzida (cinzento)
  - [ ] Ícone muda para cor muted (cinza)
  - [ ] Texto fica mais claro/cinzento
  - [ ] Chevron (seta) permanece cinza
  - [ ] Nenhum visual quebrado ou estranho
  - [ ] Transição é suave (não "pisca")
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

### Teste T9: Menu Inferior (Ícones Apenas)
**Objetivo**: Validar que menu inferior mostra apenas ícones sem rótulos

- [ ] **Pré-condição**: Estar logado (qualquer tipo de conta)
- [ ] **Passo 1**: Observar menu inferior
- [ ] **Passo 2**: Verificar que cada ícone:
  - [ ] Ícone "Home" (casa) - sem rótulo "Início"
  - [ ] Ícone "Mail" (envelope) - sem rótulo "Mensagens"
  - [ ] Ícone "Work" (pasta/mala) - sem rótulo "Gerenciar vagas" (apenas se recrutador)
  - [ ] Ícone "Business" (edifício) - sem rótulo "Empresas"
  - [ ] Ícone "Person" (pessoa) - sem rótulo "Perfil"
- [ ] **Passo 3**: Layout limpo e sem congestionamento
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

## 🔄 Testes de Fluxo Completo

### Teste T10: Login → Logout → Login Completo
**Objetivo**: Validar fluxo completo de autenticação repetida

- [ ] **Pré-condição**: Nenhuma
- [ ] **Passo 1**: Logout se houver sessão anterior
- [ ] **Passo 2**: Fazer login com Candidato A
- [ ] **Passo 3**: Navegar por algumas telas (Vagas, Mensagens, Perfil)
- [ ] **Passo 4**: Fazer logout
- [ ] **Passo 5**: Fazer login com Recrutador B
- [ ] **Passo 6**: Verificar que:
  - [ ] Dados de Candidato A não aparecem
  - [ ] Interface é de recrutador (gerenciar vagas, etc)
  - [ ] Dados de Recrutador B carregam corretamente
- [ ] **Passo 7**: Logout
- [ ] **Passo 8**: Login novamente com Candidato A
- [ ] **Passo 9**: Verificar que:
  - [ ] Todos os dados de Candidato A voltam
  - [ ] Perfil está correto
  - [ ] Histórico/aplicações estão intactos
  - [ ] Nenhuma contaminação de dados de Recrutador B
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

## 🐛 Testes de Erros e Edge Cases

### Teste T11: Logout com Erro de Rede (Simulado)
**Objetivo**: Validar tratamento de erro quando backend não responde

- [ ] **Pré-condição**: Estar logado
- [ ] **Passo 1**: Desligar WiFi/dados
- [ ] **Passo 2**: Clicar "Sair da conta" → Confirmar
- [ ] **Passo 3**: Verificar que:
  - [ ] Nenhuma tela de erro "Falha ao conectar" aparece
  - [ ] Logout local ocorre normalmente
  - [ ] Redirecionamento para login acontece
  - [ ] App não fica preso em estado de carregamento
- [ ] **Passo 4**: Ligar internet novamente
- [ ] **Passo 5**: Verificar que novo login funciona sem problemas
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

### Teste T12: Logout com App em Background
**Objetivo**: Validar que app continua funcionando se colocado em background durante logout

- [ ] **Pré-condição**: Estar logado
- [ ] **Passo 1**: Clicar "Sair da conta"
- [ ] **Passo 2**: Confirmar no alert
- [ ] **Passo 3**: Imediatamente colocar app em background (home button/minimize)
- [ ] **Passo 4**: Aguardar ~2 segundos
- [ ] **Passo 5**: Trazer app para foreground
- [ ] **Passo 6**: Verificar que:
  - [ ] Logout foi concluído
  - [ ] Tela de login é exibida
  - [ ] Nenhum estado intermédio (meia sessão)
  - [ ] Dados foram completamente limpos
- [ ] **Resultado**: ✅ PASSOU / ❌ FALHOU / ⚠️ PARCIAL
- [ ] **Notas**: _________________________________________________

---

## 📊 Resumo dos Resultados

| Teste | Passou | Falhou | Parcial | Notas |
|-------|--------|--------|---------|-------|
| T1 | ☐ | ☐ | ☐ | |
| T2 | ☐ | ☐ | ☐ | |
| T3 | ☐ | ☐ | ☐ | |
| T4 | ☐ | ☐ | ☐ | |
| T5 | ☐ | ☐ | ☐ | |
| T6 | ☐ | ☐ | ☐ | |
| T7 | ☐ | ☐ | ☐ | |
| T8 | ☐ | ☐ | ☐ | |
| T9 | ☐ | ☐ | ☐ | |
| T10 | ☐ | ☐ | ☐ | |
| T11 | ☐ | ☐ | ☐ | |
| T12 | ☐ | ☐ | ☐ | |

**Total**: ___ Passou | ___ Falhou | ___ Parcial

**Taxa de Sucesso**: ____% (Esperado: ≥ 95%)

---

## 🎯 Resultado Final

- [ ] **Funcionalidade**: ✅ OK / ❌ NÃO OK
- [ ] **UX**: ✅ OK / ❌ NÃO OK  
- [ ] **Segurança**: ✅ OK / ❌ NÃO OK
- [ ] **Performance**: ✅ OK / ❌ NÃO OK

**Status Geral**: 
- [ ] ✅ APROVADO (Implementação pronta para produção)
- [ ] ⚠️ APROVADO COM RESSALVAS (Necessárias correções menores)
- [ ] ❌ NÃO APROVADO (Necessárias correções significativas)

---

## 📝 Notas Gerais e Problemas Encontrados

```
_________________________________________________________________

_________________________________________________________________

_________________________________________________________________

_________________________________________________________________
```

---

## ✍️ Assinatura

**Testador**: _________________________ **Data**: ___/___/______

**Revisor**: __________________________ **Data**: ___/___/______

---

**Anexe evidências (screenshots, videos) se necessário.**
