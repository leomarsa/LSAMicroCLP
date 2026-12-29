# LSA Micro CLP · API REST v1

Esta API atende a um servidor central que consulta e comanda várias placas. Cada placa continua executando sua lógica local. A API sai de fábrica desativada. A Central e o transporte MQTT ficam para uma etapa posterior.

## Preparação por placa

1. Na rede de bancada, abra o IP do CLP e entre como administrador. No menu da conta, escolha **Integrações**. O caminho direto é /integracoes.
2. Anote o ID fixo da placa. O formato é lsa- seguido pelos 12 dígitos hexadecimais do MAC Wi-Fi. O nome mDNS usa o mesmo ID seguido de .local. Prefira cadastrar o ID e reservar o IP no DHCP. A central deve conferir o ID em toda consulta.
3. Informe nome, projeto e local. O limite em UTF-8 é de 48 bytes para nome e projeto e 64 para local.
4. Gere uma chave e guarde-a no cofre de segredos do servidor. São 32 bytes aleatórios exibidos como 64 caracteres hexadecimais, uma única vez. Há uma chave por placa. Gerar outra invalida a anterior, desativa o acesso e zera permissões.
5. Marque **Ativar API** e salve sem marcar saídas para iniciar em leitura. Se necessário, habilite manual e agenda de maneira independente em Q2, Q3 e Q5. As demais saídas só permitem consulta. Nenhum sensor precisa ser configurado para usar a API.
6. Para interromper o acesso, desative e salve ou revogue a chave. Isso não altera por si só o estado dos relés nem interrompe as agendas. Verifique a condição local antes de encerrar o acesso.

## Rede e segurança

Use apenas em rede local isolada de homologação. O firmware atende por HTTP na porta 80. Não encaminhe essa porta para a internet. A assinatura autentica o pedido da central, mas não cifra o tráfego nem autentica a resposta da placa. A senha do painel, os cookies e a chave durante o cadastro passam pela rede local. A chave permanece na NVS da placa e não há garantia de criptografia da flash neste projeto. Para outra rede, use um túnel privado autenticado e controle de acesso no gateway. Antes de uso em produção, valide proteção de transporte e acesso físico. Consulte o [guia REST da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html).

Nunca use a API como parada de emergência. A indicação de saída vem do PCA9557. Não comprova continuidade dos contatos, corrente, operação da bomba ou funcionamento da carga. Valide intertravamentos localmente.

## Cliente Node.js

Use Node.js 22 ou superior. Os arquivos não exigem instalação de pacotes. Configure as variáveis de ambiente LSA_URL, LSA_ID e LSA_SECRET no processo da central. A URL deve ser a origem, sem caminho adicional, por exemplo http://placa.example. Evite publicar senhas, chaves e assinaturas nos logs. A execução pela linha de comando é exclusivamente de leitura.

~~~sh
node cliente.mjs status
node cliente.mjs sensors
node --test cliente.test.mjs
~~~

O teste intercepta o transporte em memória. Não envia pacotes à placa. Para consultar uma frota, mantenha um registro por ID e instancie um cliente por placa.

~~~js
import { MicroCLP } from './cliente.mjs'
const placa = new MicroCLP({
  url: process.env.LSA_URL,
  id: process.env.LSA_ID,
  secret: process.env.LSA_SECRET
})
const estado = await placa.read('status')
console.log(estado.id, estado.rev, estado.relays)
~~~

Use uma fila por placa e paralelismo limitado entre placas. Comece com uma consulta de status a cada 5 segundos por controlador, com atraso aleatório. Acompanhe o horário de recebimento. Após perda de resposta, marque os dados como indisponíveis e faça nova consulta. Não repita automaticamente uma escrita sem confirmação.

## Contrato de leitura

Todos os caminhos usam o prefixo /api/v1/. Métodos GET sem parâmetros, cookies ou Origin. Quando desativada, a API responde com HTTP 404. Quando ativada, apenas challenge dispensa assinatura.

| GET | Conteúdo |
| --- | --- |
| challenge | id, boot, nonce e ttl em segundos. Um desafio por requisição. |
| device | Identificação e permissões manualMask e scheduleMask. Q1 usa o bit 0, Q2 o bit 1 e assim por diante. |
| status | Saúde, entradas, medições, seis saídas e agendas em uma consulta. |
| health | uptime em segundos, wifiDbm, chipC, freeBytes, heapBytes, expander, storage, clockReady e localEpoch quando válido. |
| inputs | adcMv com A1 a A4 após o divisor, digital com D1 a D4 e pulses desde a partida em D3. |
| sensors | sensors com input, adcMv, unit, state e value. Unidades liters, humidityPct e ambientC. |
| relays | relays com q, on, mode, input, minutes e restore. mode pode ser manual, schedule ou input. |
| schedules | schedules com q, saved, enabled e, se salva, start, end, days e resume. |
| events | Últimos 16 eventos em RAM, mais recentes primeiro, com segundos desde a partida. |

Sem sensor calibrado, value é null. Os estados possíveis são uncalibrated, invalid, out_of_range e ok. Uma leitura na faixa não comprova que o sensor está conectado. Se o expansor falhar, on é null. Não converta null em zero ou desligado. localEpoch é o calendário **local** do DS3231 representado em segundos, sem deslocamento adicional. Não é uma referência de instante UTC. O servidor deve manter o fuso de cada local e registrar seu próprio instante de recebimento.

## Autenticação

1. Solicite GET /api/v1/challenge. Confira o ID esperado. O desafio vence em até 10 segundos. A placa mantém até oito desafios pendentes, substituindo os mais antigos.
2. Com a chave decodificada de hexadecimal para bytes, calcule HMAC-SHA256 sobre a seguinte sequência UTF-8. Use um caractere LF entre os seis campos. O corpo GET é vazio, portanto a mensagem termina em LF no GET. No PUT não adicione quebra após o JSON. Assine os mesmos bytes que serão enviados.
3. Envie o nonce no cabeçalho X-LSA-Nonce e a assinatura hexadecimal minúscula de 64 caracteres em X-LSA-Signature. O exemplo executável está em cliente.mjs.

~~~text
id
boot
nonce
MÉTODO
/caminho/completo
corpo
~~~

## Escrita por canal

O cliente disponibiliza setRelay(q, on, estado) e setSchedule(q, plano, estado). Consulte status imediatamente antes da decisão. Cada escrita pede um desafio novo e inclui id, boot e rev do estado que motivou a decisão. A revisão é global para os seis canais. Após qualquer alteração, releia status ou utilize a resposta confirmada. O corpo deve ser application/json, limitado a 512 bytes e sem campos extras.

| PUT | Campos além de id, boot e rev | Efeito |
| --- | --- | --- |
| /api/v1/relays/{q} | on booleano | Define o estado manual. Bloqueado durante agenda ou automação por entrada. Para ligar, o limite local deve estar entre 1 e 15 minutos, com retomada manual desativada. |
| /api/v1/schedules/{q} | enabled verdadeiro, start, end, days, resume | Grava e ativa a agenda. Pode ligar imediatamente se estiver no período. Requer relógio válido. |
| /api/v1/schedules/{q} | enabled falso | Pausa a agenda ativa e comanda o desligamento. Mantém os horários salvos. |

start e end são minutos desde a meia-noite local de 0 a 1439 e devem ser diferentes. Se end for menor, o intervalo termina no dia seguinte. days é uma máscara de 1 a 127, domingo vale 1, segunda 2, terça 4, quarta 8, quinta 16, sexta 32 e sábado 64. Todos os dias valem 127. Para 18h–23h, use 1080 e 1380. resume habilita retomada automática após reinício e operação sem Wi-Fi. Apenas um intervalo por canal. Não há comando remoto para configurar sensores, alterar relógio ou senhas, liberar canais ou substituir regras por entrada.

## Diagnóstico

| HTTP | Interpretação |
| --- | --- |
| 200 | Pedido processado. Confira o campo on e a condição de leitura. |
| 400 / 413 | Dados inválidos, formato incorreto ou corpo grande demais. |
| 401 | Autenticação recusada ou desafio vencido ou já consumido. |
| 403 | Canal sem autorização ou requisição com contexto de navegador. |
| 404 / 405 | Integração desligada, caminho ou método inválido. |
| 409 | Estado divergente, modo incompatível, limite manual ou relógio. Releia a placa. |
| 503 | Falha de hardware ou armazenamento. Verifique o controlador localmente. |

Desenvolvido por lsabrasil.com.br
