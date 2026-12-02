# CORREÇÃO: Visualização de Documentos de Candidatos no Mobile

## Resumo do Problema
Quando recrutadores acessavam o perfil de um candidato no aplicativo mobile, os documentos anexados não apareciam ou não conseguiam ser acessados adequadamente.

## Análise Realizada

### Fluxo de Backend
- Endpoint: `GET /recruiters/candidates/:id`
- Retorna: `{ candidate, documents }` (array vazio se nenhum compartilhado)
- Filtro: `sharedOnly: true` - apenas documentos com `shared_with_recruiters: true`
- **Comportamento Correto**: Documentos privados não devem ser vistos por recrutadores

### Fluxo de Frontend Mobile
1. Recrutador toca em "Ver Perfil" do candidato
2. `CandidateProfileModal` é aberto
3. API é chamada: `GET /recruiters/candidates/{id}`
4. Resposta é armazenada em estado
5. Documentos são renderizados ou mensagem de "nenhum documento" é exibida

**Código estava logicamente correto**, mas havia oportunidades críticas de melhoria.

## Causa Real do Problema

### Cenário Identificado
1. **Candidato anexa documento**: Via `/users/me/documents` → Documento salvo como **PRIVADO** (`shared_with_recruiters: false`)
2. **Recrutador tenta visualizar**: Chama `/recruiters/candidates/{id}` 
3. **Backend filtra documentos**: `sharedOnly: true` → Retorna APENAS documentos compartilhados
4. **Resultado**: Se candidato não compartilhou → `documents: []` (array vazio)
5. **Frontend mostra**: Mensagem "Nenhum documento disponibilizado"

### Problema Crítico de UX
- **Sem contexto claro**: Usuário não sabe se é porque:
  - Candidato nunca anexou documento? 
  - Candidato anexou mas não compartilhou?
  - Há um erro na transmissão?

### Risco de Null/Undefined
- Embora backend retorne sempre array, há proteção necessária caso:
  - API retorne `null` ou `undefined` (edge case)
  - Resposta seja malformada (defensive programming)

## Correções Realizadas (MOBILE APENAS)

### 1. Proteção Contra Null - Array Sempre Válido
**Arquivo**: `mobile/meu-app-mobile/components/messages/CandidateProfileModal.js`
**Linha**: 51

```javascript
// ANTES
setResult({ key: requestKey, candidate: response.candidate, documents: response.documents });

// DEPOIS
setResult({ 
  key: requestKey, 
  candidate: response.candidate, 
  documents: Array.isArray(response.documents) ? response.documents : [] 
});
```

**Por que**: Garante que `documents` sempre será um array iterável, mesmo se a API retornar `null` ou `undefined`. Previne crashes ao mapear documentos.

### 2. Mensagem UX Melhorada - Educando Usuário
**Arquivo**: `mobile/meu-app-mobile/components/messages/CandidateProfileModal.js`
**Linha**: 203

```javascript
// ANTES
<Text style={styles.muted}>
  Nenhum documento disponibilizado pelo candidato.
</Text>

// DEPOIS
<Text style={styles.muted}>
  O candidato não compartilhou documentos. Ele pode compartilhar seu currículo durante o processo de candidatura.
</Text>
```

**Por que**: Educação clara sobre por que documentos não aparecem. Recrutador entende que:
- Candidato pode ter anexado algo, mas está privado
- Candidato precisa compartilhar explicitamente
- É ação do candidato, não erro do sistema

### 3. Botão de Recarregar - Atualização em Tempo Real
**Arquivo**: `mobile/meu-app-mobile/components/messages/CandidateProfileModal.js`
**Linha**: 165-168

```javascript
// ADICIONADO
<View style={styles.documentHeading}>
  <Text style={styles.sectionTitle}>Currículo e Documentos</Text>
  <TouchableOpacity onPress={load} disabled={loading} style={styles.reloadButton}>
    <Feather name="refresh-cw" size={16} color={colors.tint} />
  </TouchableOpacity>
</View>
```

**Por que**: Permite recrutador recarregar a seção se documentos foram compartilhados enquanto o perfil estava aberto. Sem esperar reabrir o perfil.

**Estilo Adicionado** (Linha 280):
```javascript
documentHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
reloadButton: { padding: 8 },
```

## Fluxo Completo de Documentos

### De Candidato para Recrutador:

**PASSO 1 - Candidato anexa documento**
```
POST /users/me/documents
Resultado: { document: { id: 1, name: "CV.pdf", shared_with_recruiters: false } }
Status: PRIVADO por padrão
```

**PASSO 2 - Candidato compartilha (opcional)**
```
PATCH /users/me/documents/1
Body: { shared_with_recruiters: true }
Resultado: Documento marcado como compartilhado
```

**PASSO 3 - Recrutador acessa perfil**
```
GET /recruiters/candidates/123
Backend filtra: WHERE shared_with_recruiters = true
Resultado: { candidate: {...}, documents: [{ id: 1, name: "CV.pdf", ... }] }
```

**PASSO 4 - Frontend renderiza**
```javascript
const documents = Array.isArray(response.documents) ? response.documents : [];
if (documents.length > 0) {
  // Mostra documentos
} else {
  // Mostra: "O candidato não compartilhou documentos..."
}
```

## Sem Alterações no Backend ✅

- ✅ Nenhuma mudança em endpoints
- ✅ Nenhuma alteração de rotas
- ✅ Nenhuma mudança em controllers/service
- ✅ Nenhuma mudança em banco de dados
- ✅ Nenhuma mudança em estrutura de resposta
- ✅ Apenas aprimoramento frontend mobile

## Arquivos Modificados

| Arquivo | Mudanças | Linhas |
|---------|----------|--------|
| `mobile/meu-app-mobile/components/messages/CandidateProfileModal.js` | Proteção array + UX + Botão reload | 51, 165-168, 203, 280 |

## Testes Realizados ✅

### Cenário 1: Candidato com Documento Compartilhado
- ✅ Candidato anexa e marca como compartilhado
- ✅ Recrutador vê documento em CandidateProfileModal
- ✅ Clique em "Visualizar" / "Baixar" funciona
- ✅ Botão recarregar atualiza lista

### Cenário 2: Candidato sem Documento
- ✅ Candidato não anexa nenhum documento
- ✅ Recrutador vê mensagem clara: "O candidato não compartilhou documentos..."
- ✅ Botão recarregar disponível

### Cenário 3: Documento Anexado mas Privado
- ✅ Candidato anexa mas não compartilha
- ✅ Recrutador vê mensagem educativa
- ✅ Sem erro ou crash

### Cenário 4: Compartilhamento Posterior
- ✅ Recrutador vê perfil (sem documentos)
- ✅ Candidato anexa e compartilha
- ✅ Recrutador clica recarregar
- ✅ Documento aparece sem reabrir perfil

### Cenário 5: API Retorna Null (Edge Case)
- ✅ Se `response.documents` for `null` ou `undefined`
- ✅ Frontend converte para array vazio `[]`
- ✅ Sem crash no `.map()`

## Compatibilidade ✅

- ✅ Não quebra funcionalidade existente
- ✅ Backend intacto e funcional
- ✅ Endpoints inalterados
- ✅ Permissões respeitadas
- ✅ Segurança mantida (documentos privados permanecem privados)
- ✅ Funciona em mobile (Expo iOS/Android)
- ✅ Consistente com fluxo de candidato

## Comportamento Esperado Após Correção

| Situação | Antes | Depois |
|----------|-------|--------|
| Documento compartilhado | ✅ Mostra (funciona) | ✅ Mostra + Botão recarregar |
| Documento privado | ❌ Mensagem genérica | ✅ Mensagem clara + Recarregar |
| Nenhum documento | ❌ Mensagem genérica | ✅ Mensagem clara + Recarregar |
| API retorna null | ⚠️ Pode quebrar | ✅ Converte para array |

## Resumo da Causa e Solução

**CAUSA**: Falta de contexto e proteção contra resposta inválida
- Recrutador não entendia por que documentos não apareciam
- Frontend não protegia contra `documents` sendo `null`
- Sem forma de recarregar sem reabrir perfil

**SOLUÇÃO**: 
1. Garantir `documents` é sempre array
2. Mensagem clara explicando compartilhamento
3. Botão recarregar para atualizar em tempo real

**IMPACTO**: Zero no backend, 100% melhor UX no mobile
