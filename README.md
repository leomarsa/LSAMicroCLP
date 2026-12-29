# LSA Micro CLP | PLC-100 V1

Painel embarcado no ESP32-C6 com a expansão CANADUINO PLC-100 V1. Opera na rede local sem servidor no computador. A API REST v1 está desativada por padrão e prepara a integração com o futuro **LSA CLP Manager Controller**. Consulte o [guia da API](integracao/README.md) e o [contrato OpenAPI](integracao/openapi.json).

**[Explorar o painel e suas aplicações →](https://leomarsa.github.io/LSAMicroCLP/)**

[![Painel do LSA Micro CLP em homologação](docs/telas/home.png)](https://leomarsa.github.io/LSAMicroCLP/)

## Telas e aplicações

| Controle manual de seis relés | Irrigação e iluminação por horário |
| --- | --- |
| [![Relés](docs/telas/reles.png)](docs/telas/reles.png) | [![Agendas](docs/telas/agendas.png)](docs/telas/agendas.png) |
| **Monitoramento da caixa de água** | **Calibração de sensores** |
| [![Reservatório](docs/telas/reservatorio.png)](docs/telas/reservatorio.png) | [![Sensores](docs/telas/sensores.png)](docs/telas/sensores.png) |
| **Automação por entrada digital** | **Integração com a central** |
| [![Automações](docs/telas/automacoes.png)](docs/telas/automacoes.png) | [Cliente Node.js e contrato OpenAPI](integracao/README.md) |

As imagens registram a bancada em um instante de homologação. O estado comandado de uma saída não confirma a operação do equipamento. A leitura do tanque depende de sensor instalado e calibrado.

## CANADUINO ESP32 PLC-100 V1 · SKU 26942

A expansão de 100 × 80 mm recebe o módulo Espressif ESP32-C6-DevKitC. O projeto usa a rede Wi-Fi e o relógio DS3231 com bateria para manter a referência de horário das agendas.

| Recurso físico | Especificação do fabricante |
| --- | --- |
| Alimentação | 12 a 24 V CC, 0,5 A |
| Entradas digitais | 4 canais de 3,3 a 24 V |
| Entradas analógicas | 4 canais de 0 a 10 V, resolução ajustável |
| Saídas analógicas | 4 canais de 0 a 10 V, resolução de 2,5 mV. Recurso de hardware sem comando nesta interface |
| Relés | 6 saídas, indicação nominal de 250 V / 5 A. Verifique a adequação à carga antes de instalar |
| Expansão | I²C em conector Qwiic, lógica de 3,3 V |
| Alimentação auxiliar | 3,3 V via I²C e 5 V ou 10 V nos bornes, 100 mA por saída indicada |

Com alimentação de 12 V, a tensão máxima nas saídas analógicas é aproximadamente 9,6 V. Para atingir 10 V, a CANADUINO especifica pelo menos 12,2 V de alimentação.

[Produto e especificações](https://www.canaduino.ca/product/canaduino-esp32-plc-100-v1-for-espressif-esp32-c6-devkitc/) · [Esquema e mapeamento de portas](https://www.canaduino.ca/downloads/ESP32%20PLC%20100%20V1_SCH.pdf) · [Exemplo do fabricante](https://www.canaduino.ca/downloads/ESP32_PLC-100_demo.zip)

## Preparar uma placa

Use Python 3.10+, Node.js 22+, Arduino IDE ou CLI com suporte ESP32-C6 e ArduinoJson 7. Execute na raiz do projeto.

1. Rode `python configurar.py` em um terminal privado para criar os dados do Wi-Fi e as credenciais iniciais dos três perfis. Senhas já gravadas na memória da placa permanecem após uma atualização.
2. Execute `node firmware/LSAMicroCLP/empacotar.cjs` para gerar o painel embarcado. Repita após alterar a interface.
3. Compile com `arduino-cli compile -b esp32:esp32:esp32c6 firmware/LSAMicroCLP` ou abra o sketch na IDE. Confira o tamanho da partição antes de gravar.
4. Homologue sem cargas nos contatos. Localize o IP atribuído pelo roteador e abra esse endereço no navegador. As rotas abaixo são relativas ao endereço da placa.

O painel usa HTTP. Restrinja o acesso à rede de testes confiável. Os cabeçalhos privados e os binários contêm dados sensíveis. Mantenha-os fora do Git. Para testar o cliente sem acionar hardware, execute `node --test integracao/cliente.test.mjs`.

## Onde encontrar cada função

| Página | Serviço e ações |
| --- | --- |
| Home · `/` | Leituras a cada 2 segundos com a página visível. Mostra o relógio, a próxima ação da agenda, a saúde do chip, o reservatório, as saídas e os serviços. |
| Relés · `/reles` | Comando manual, retorno após reinício e limite de tempo. |
| Agendas · `/agendas` | Criar, alterar, pausar e excluir horários por canal. |
| Entradas · `/bancada` | Consultar A1–A4, D1–D4, pulsos e respostas I²C. |
| Reservatório · `/reservatorio` | Acompanhar volume, percentual, ADC de A1, nível lógico de D1 e saída Q1. |
| Sensores · `/sensores` | Visualizar medições e, como admin, calibrar A1, A2 e A3. |
| Automações · `/automacoes` | Associar entradas digitais a saídas permitidas. |
| Sistema · `/sistema` | Verificar memória, comunicação, RTC e sincronizar o horário. |
| Eventos · `/historico` | Conferir registros a cada 5 segundos ou atualizar manualmente. |
| Usuários · `/usuarios` | Alterar senhas pelo menu da conta admin. |

## Instalação dos sensores

A calibração está desativada até que sejam gravadas referências reais. As entradas usam milivolts medidos no **ADC do ESP32**, após o divisor da placa. O valor lido difere da tensão aplicada ao borne. Use **Ler** no formulário para capturar a leitura mais recente. Não use valores nominais de placa como referência do ADC.

1. Com o sensor instalado e validado, abra Serviços → Sensores como admin. Selecione Calibrar na entrada desejada.
2. Para A1 use volumes conhecidos entre 0 e 20.000 litros. Para A2 use umidade relativa em % e para A3, temperatura ambiente em °C. A4 permanece livre. O contador em D3 informa pulsos desde a partida.
3. Espere a medição estabilizar. Registre de 2 a 8 pares de mV e valores de referência. Ordene por mV crescente. Os valores devem seguir uma única direção. Em caixas de seção variável, inclua pontos intermediários medidos.
4. Salve na placa e verifique com uma referência independente. A interpolação é linear entre pontos consecutivos. Não há extrapolação fora da faixa. Um sensor desconectado que gere um sinal dentro da faixa não é detectado automaticamente.
5. Em A1 o percentual representa o volume dividido por 20.000 L. A indicação gráfica acompanha o percentual de volume. Não representa a altura geométrica em caixas irregulares.

Os pontos ficam na memória não volátil. Limpar remove apenas a tabela da entrada selecionada. A medição analógica serve ao monitoramento e não comanda a bomba.

## Operação sem cargas

- Home apresenta as saídas do expansor, a próxima ação agendada, o relógio e a saúde do ESP32. A temperatura é interna ao chip.
- Relés físicos identifica Q1 a Q6, correspondentes a REL1 a REL6. Os nomes indicam as funções planejadas. O retorno elétrico do PCA9557 não comprova o fechamento dos contatos nem o funcionamento de equipamentos.
- Entradas mostra níveis lógicos, milivolts no ADC após o divisor, contagem de pulsos em D3 e respostas I²C. Sem sensor calibrado, não há leitura de litros, temperatura ambiente ou consumo.
- Eventos mostra até 16 registros em memória desde a última partida. O tempo de cada registro é relativo à inicialização.
- O administrador configura os modos e altera senhas no menu da conta. O operador pode comandar e pausar saídas. Monitor tem acesso de leitura.

## Partida e programação

Em Relés físicos, desligue ou pause o canal antes de usar Configurar. Q1, Q4 e Q6 iniciam desligados e permitem comando manual de 1 a 15 minutos. Em Q2, Q3 e Q5, o administrador pode definir de 1 a 1.440 minutos ou escolher Sem limite de tempo. Restaurar último estado manual permite religamento após reinício e funcionamento sem Wi-Fi. Um limite finito inclui o período desligado e depende do DS3231 válido. Fechar o navegador não encerra um comando.

Programar salva na memória da placa os dias de início e um intervalo por saída. Um fim anterior ao início indica a madrugada seguinte. Uma agenda ativada dentro do período pode ligar imediatamente. Nas saídas que admitem retomada, marque a opção para manter a agenda sem rede e após reiniciar. As outras agendas ficam pausadas após perda de rede ou reinício. Confira o horário local do DS3231.

A opção Seguir entrada permite associar Q2, Q3 ou Q5 a D1, D2 ou D4. Duas leituras altas consecutivas ativam e uma leitura baixa desativa. A regra permanece após reiniciar e pode acionar a saída sem rede. As entradas devem ter sinal estável e verificado antes da ativação. A regra não constitui proteção de máquina.

Desligar todos solicita a desativação, pausa as agendas e remove as vinculações de entradas. O comando web não é uma parada de emergência. Os testes foram feitos sem cargas. A integração com sensores e a continuidade dos contatos ainda precisam de validação.

Desenvolvido por lsabrasil.com.br
