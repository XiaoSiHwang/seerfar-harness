/** Copy for the Seerfar settings section in every shipped client locale. */

/** Every key the Seerfar settings section reads; `{ref}`, `{used}`, and `{limit}` are substituted at render. */
export type SeerfarSettingsLocaleKey =
  | 'nav'
  | 'title'
  | 'intro'
  | 'guideLink'
  | 'keySection'
  | 'keyConfigured'
  | 'keyMissing'
  | 'keyStored'
  | 'keyFromEnvironment'
  | 'keyPlaceholder'
  | 'keyHint'
  | 'save'
  | 'saving'
  | 'remove'
  | 'removing'
  | 'saveFailed'
  | 'loadFailed'
  | 'retry'
  | 'connectionSection'
  | 'endpoint'
  | 'test'
  | 'testing'
  | 'quotaCredits'
  | 'quotaFreeMonth'
  | 'testSucceeded'
  | 'testMissing'
  | 'testFailed'

/** Chinese copy. */
export const zh: Record<SeerfarSettingsLocaleKey, string> = {
  nav: 'Seerfar',
  title: 'Seerfar 市场数据',
  intro: 'Seerfar 工具使用你的 Seerfar Open API Key 读取 Ozon 与 Wildberries 市场数据。Key 保存在本机，只会发送给 Seerfar。',
  guideLink: 'Open API 文档',
  keySection: 'API Key',
  keyConfigured: '已配置',
  keyMissing: '未配置',
  keyStored: '已保存的 Key',
  keyFromEnvironment: '来自环境变量 {ref}',
  keyPlaceholder: '粘贴 Seerfar API Key',
  keyHint: 'Key 保存在凭据文件的 {ref} 引用下。此处保存的 Key 会覆盖启动环境中的 {ref}；删除后回退到环境变量。',
  save: '保存',
  saving: '保存中…',
  remove: '删除',
  removing: '删除中…',
  saveFailed: 'Key 未能保存。',
  loadFailed: '无法从 Host 读取 Seerfar 配置。',
  retry: '重试',
  connectionSection: '连接',
  endpoint: '接口地址',
  test: '测试连接',
  testing: '测试中…',
  quotaCredits: '已用额度：{used} / {limit}',
  quotaFreeMonth: '本月免费额度：{used} / {limit}',
  testSucceeded: '连接测试成功。',
  testMissing: '尚未配置 API Key。',
  testFailed: '连接测试失败。',
}

/** English copy. */
export const en: Record<SeerfarSettingsLocaleKey, string> = {
  nav: 'Seerfar',
  title: 'Seerfar market data',
  intro: 'Seerfar tools read Ozon and Wildberries market data with your Seerfar Open API key. The key stays on this machine and is sent only to Seerfar.',
  guideLink: 'Open API documentation',
  keySection: 'API key',
  keyConfigured: 'Configured',
  keyMissing: 'Not configured',
  keyStored: 'Stored key',
  keyFromEnvironment: 'From environment variable {ref}',
  keyPlaceholder: 'Paste your Seerfar API key',
  keyHint: 'The key is stored in the credential file under {ref}. A stored key overrides {ref} from the launch environment; removing it falls back to the environment.',
  save: 'Save',
  saving: 'Saving…',
  remove: 'Remove',
  removing: 'Removing…',
  saveFailed: 'The key could not be saved.',
  loadFailed: 'The Seerfar settings could not be read from the host.',
  retry: 'Retry',
  connectionSection: 'Connection',
  endpoint: 'Endpoint',
  test: 'Test connection',
  testing: 'Testing…',
  quotaCredits: 'Credits used: {used} of {limit}',
  quotaFreeMonth: 'Free monthly credits used: {used} of {limit}',
  testSucceeded: 'The connection test succeeded.',
  testMissing: 'No API key is configured yet.',
  testFailed: 'The connection test failed.',
}

/** Japanese copy. */
export const ja: Record<SeerfarSettingsLocaleKey, string> = {
  nav: 'Seerfar',
  title: 'Seerfar マーケットデータ',
  intro: 'Seerfar ツールは Seerfar Open API キーで Ozon と Wildberries のマーケットデータを読み取ります。キーはこのコンピューターに保存され、Seerfar にのみ送信されます。',
  guideLink: 'Open API ドキュメント',
  keySection: 'API キー',
  keyConfigured: '設定済み',
  keyMissing: '未設定',
  keyStored: '保存済みのキー',
  keyFromEnvironment: '環境変数 {ref} から読み込み',
  keyPlaceholder: 'Seerfar API キーを貼り付け',
  keyHint: 'キーは認証情報ファイルの {ref} に保存されます。保存したキーは起動環境の {ref} より優先され、削除すると環境変数に戻ります。',
  save: '保存',
  saving: '保存中…',
  remove: '削除',
  removing: '削除中…',
  saveFailed: 'キーを保存できませんでした。',
  loadFailed: 'Host から Seerfar 設定を読み取れませんでした。',
  retry: '再試行',
  connectionSection: '接続',
  endpoint: 'エンドポイント',
  test: '接続をテスト',
  testing: 'テスト中…',
  quotaCredits: 'クレジット使用量: {used} / {limit}',
  quotaFreeMonth: '今月の無料クレジット: {used} / {limit}',
  testSucceeded: '接続テストに成功しました。',
  testMissing: 'API キーがまだ設定されていません。',
  testFailed: '接続テストに失敗しました。',
}

/** Spanish copy. */
export const es: Record<SeerfarSettingsLocaleKey, string> = {
  nav: 'Seerfar',
  title: 'Datos de mercado de Seerfar',
  intro: 'Las herramientas de Seerfar leen datos de mercado de Ozon y Wildberries con tu clave de Seerfar Open API. La clave se guarda en este equipo y solo se envía a Seerfar.',
  guideLink: 'Documentación de Open API',
  keySection: 'Clave de API',
  keyConfigured: 'Configurada',
  keyMissing: 'Sin configurar',
  keyStored: 'Clave guardada',
  keyFromEnvironment: 'Desde la variable de entorno {ref}',
  keyPlaceholder: 'Pega tu clave de Seerfar API',
  keyHint: 'La clave se guarda en el archivo de credenciales bajo {ref}. Una clave guardada sustituye a {ref} del entorno de inicio; al eliminarla se vuelve al entorno.',
  save: 'Guardar',
  saving: 'Guardando…',
  remove: 'Eliminar',
  removing: 'Eliminando…',
  saveFailed: 'No se pudo guardar la clave.',
  loadFailed: 'No se pudo leer la configuración de Seerfar desde el host.',
  retry: 'Reintentar',
  connectionSection: 'Conexión',
  endpoint: 'Punto de acceso',
  test: 'Probar conexión',
  testing: 'Probando…',
  quotaCredits: 'Créditos usados: {used} de {limit}',
  quotaFreeMonth: 'Créditos gratuitos mensuales usados: {used} de {limit}',
  testSucceeded: 'La prueba de conexión se completó correctamente.',
  testMissing: 'Aún no hay ninguna clave de API configurada.',
  testFailed: 'La prueba de conexión falló.',
}

/** French copy. */
export const fr: Record<SeerfarSettingsLocaleKey, string> = {
  nav: 'Seerfar',
  title: 'Données de marché Seerfar',
  intro: "Les outils Seerfar lisent les données de marché Ozon et Wildberries avec votre clé Seerfar Open API. La clé reste sur cet ordinateur et n'est envoyée qu'à Seerfar.",
  guideLink: 'Documentation Open API',
  keySection: 'Clé API',
  keyConfigured: 'Configurée',
  keyMissing: 'Non configurée',
  keyStored: 'Clé enregistrée',
  keyFromEnvironment: "Depuis la variable d'environnement {ref}",
  keyPlaceholder: 'Collez votre clé Seerfar API',
  keyHint: "La clé est enregistrée dans le fichier d'identifiants sous {ref}. Une clé enregistrée prime sur {ref} de l'environnement de lancement ; la supprimer revient à l'environnement.",
  save: 'Enregistrer',
  saving: 'Enregistrement…',
  remove: 'Supprimer',
  removing: 'Suppression…',
  saveFailed: "La clé n'a pas pu être enregistrée.",
  loadFailed: "Impossible de lire la configuration Seerfar depuis l'hôte.",
  retry: 'Réessayer',
  connectionSection: 'Connexion',
  endpoint: 'Point de terminaison',
  test: 'Tester la connexion',
  testing: 'Test en cours…',
  quotaCredits: 'Crédits utilisés : {used} sur {limit}',
  quotaFreeMonth: 'Crédits gratuits mensuels utilisés : {used} sur {limit}',
  testSucceeded: 'Le test de connexion a réussi.',
  testMissing: "Aucune clé API n'est encore configurée.",
  testFailed: 'Le test de connexion a échoué.',
}

/** German copy. */
export const de: Record<SeerfarSettingsLocaleKey, string> = {
  nav: 'Seerfar',
  title: 'Seerfar-Marktdaten',
  intro: 'Die Seerfar-Werkzeuge lesen Marktdaten von Ozon und Wildberries mit deinem Seerfar-Open-API-Schlüssel. Der Schlüssel bleibt auf diesem Rechner und wird nur an Seerfar gesendet.',
  guideLink: 'Open-API-Dokumentation',
  keySection: 'API-Schlüssel',
  keyConfigured: 'Konfiguriert',
  keyMissing: 'Nicht konfiguriert',
  keyStored: 'Gespeicherter Schlüssel',
  keyFromEnvironment: 'Aus der Umgebungsvariable {ref}',
  keyPlaceholder: 'Seerfar-API-Schlüssel einfügen',
  keyHint: 'Der Schlüssel liegt in der Anmeldedatei unter {ref}. Ein gespeicherter Schlüssel überschreibt {ref} aus der Startumgebung; nach dem Entfernen gilt wieder die Umgebung.',
  save: 'Speichern',
  saving: 'Wird gespeichert…',
  remove: 'Entfernen',
  removing: 'Wird entfernt…',
  saveFailed: 'Der Schlüssel konnte nicht gespeichert werden.',
  loadFailed: 'Die Seerfar-Einstellungen konnten nicht vom Host gelesen werden.',
  retry: 'Wiederholen',
  connectionSection: 'Verbindung',
  endpoint: 'Endpunkt',
  test: 'Verbindung testen',
  testing: 'Wird getestet…',
  quotaCredits: 'Verbrauchte Credits: {used} von {limit}',
  quotaFreeMonth: 'Verbrauchte kostenlose Monats-Credits: {used} von {limit}',
  testSucceeded: 'Der Verbindungstest war erfolgreich.',
  testMissing: 'Es ist noch kein API-Schlüssel konfiguriert.',
  testFailed: 'Der Verbindungstest ist fehlgeschlagen.',
}

/** Russian copy. */
export const ru: Record<SeerfarSettingsLocaleKey, string> = {
  nav: 'Seerfar',
  title: 'Рыночные данные Seerfar',
  intro: 'Инструменты Seerfar читают рыночные данные Ozon и Wildberries с помощью ключа Seerfar Open API. Ключ хранится на этом компьютере и отправляется только в Seerfar.',
  guideLink: 'Документация Open API',
  keySection: 'Ключ API',
  keyConfigured: 'Настроен',
  keyMissing: 'Не настроен',
  keyStored: 'Сохранённый ключ',
  keyFromEnvironment: 'Из переменной окружения {ref}',
  keyPlaceholder: 'Вставьте ключ Seerfar API',
  keyHint: 'Ключ хранится в файле учётных данных под {ref}. Сохранённый ключ заменяет {ref} из окружения запуска; после удаления снова используется окружение.',
  save: 'Сохранить',
  saving: 'Сохранение…',
  remove: 'Удалить',
  removing: 'Удаление…',
  saveFailed: 'Не удалось сохранить ключ.',
  loadFailed: 'Не удалось прочитать настройки Seerfar с хоста.',
  retry: 'Повторить',
  connectionSection: 'Подключение',
  endpoint: 'Адрес',
  test: 'Проверить подключение',
  testing: 'Проверка…',
  quotaCredits: 'Использовано кредитов: {used} из {limit}',
  quotaFreeMonth: 'Использовано бесплатных кредитов за месяц: {used} из {limit}',
  testSucceeded: 'Проверка подключения прошла успешно.',
  testMissing: 'Ключ API ещё не настроен.',
  testFailed: 'Проверка подключения не удалась.',
}

/** Portuguese copy. */
export const pt: Record<SeerfarSettingsLocaleKey, string> = {
  nav: 'Seerfar',
  title: 'Dados de mercado do Seerfar',
  intro: 'As ferramentas do Seerfar leem dados de mercado da Ozon e da Wildberries com a sua chave do Seerfar Open API. A chave fica neste computador e é enviada apenas ao Seerfar.',
  guideLink: 'Documentação do Open API',
  keySection: 'Chave de API',
  keyConfigured: 'Configurada',
  keyMissing: 'Não configurada',
  keyStored: 'Chave salva',
  keyFromEnvironment: 'Da variável de ambiente {ref}',
  keyPlaceholder: 'Cole sua chave do Seerfar API',
  keyHint: 'A chave é salva no arquivo de credenciais em {ref}. Uma chave salva substitui {ref} do ambiente de inicialização; ao removê-la, o ambiente volta a valer.',
  save: 'Salvar',
  saving: 'Salvando…',
  remove: 'Remover',
  removing: 'Removendo…',
  saveFailed: 'Não foi possível salvar a chave.',
  loadFailed: 'Não foi possível ler as configurações do Seerfar no host.',
  retry: 'Tentar novamente',
  connectionSection: 'Conexão',
  endpoint: 'Endpoint',
  test: 'Testar conexão',
  testing: 'Testando…',
  quotaCredits: 'Créditos usados: {used} de {limit}',
  quotaFreeMonth: 'Créditos gratuitos mensais usados: {used} de {limit}',
  testSucceeded: 'O teste de conexão foi concluído com sucesso.',
  testMissing: 'Nenhuma chave de API foi configurada ainda.',
  testFailed: 'O teste de conexão falhou.',
}
