// Run once in a private Apps Script project. Keep the response sheet restricted.
function createHayraForm() {
  const form = FormApp.create('HAYRA • Stellar Testnet')
  form.setDescription('Testnet feedback for HAYRA. Name and email are for private review. Never enter a secret key or password. Publishing your public wallet is optional.')
  const sheet = SpreadsheetApp.create('HAYRA private responses')
  form.addTextItem().setTitle('Name').setRequired(true)
  form.addTextItem().setTitle('Email').setValidation(FormApp.createTextValidation().requireTextIsEmail().build()).setRequired(true)
  form.addTextItem().setTitle('Wallet').setValidation(FormApp.createTextValidation().requireTextMatchesPattern('^G[A-Z2-7]{55}$').build()).setRequired(true)
  for (const field of ['Rating','Ease']) form.addScaleItem().setTitle(field).setBounds(1,5).setLabels('Poor','Excellent').setRequired(true)
  for (const field of ['Issues','Suggestions']) form.addParagraphTextItem().setTitle(field)
  form.addMultipleChoiceItem().setTitle('Publish wallet').setHelpText('May HAYRA list your Testnet public address and Explorer link in the public project README?').setChoiceValues(['Yes','No']).setRequired(true)
  form.setDestination(FormApp.DestinationType.SPREADSHEET,sheet.getId())
  form.setPublishingSummary(false)
  return form.getPublishedUrl()
}
