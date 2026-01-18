import { Faker, pt_BR, en } from '@faker-js/faker';
import { createObjectCsvWriter } from 'csv-writer';
import * as path from 'path';
import * as fs from 'fs';

/* ===========================
   BOOTSTRAP
=========================== */

const faker = new Faker({ locale: [pt_BR, en] });

console.log('🚀 Script iniciado');
console.log('📁 Diretório atual:', process.cwd());

/* ===========================
   TIPOS
=========================== */

type FieldMapping = {
  identifier: string;
  zoppyIdentifier: string;
};

type CustomField = {
  customField: {
    name: string;
    valueType: 'NUMBER' | 'STRING' | 'DATE' | 'BOOLEAN';
  };
};

type FieldConfig = FieldMapping | CustomField;

/* ===========================
   "ENUMS" (as const)
=========================== */

const UploadDataAllowedCustomerFields = {
  NAME: "name",
  PHONE: "phone",
  EMAIL: "email",
  BIRTHDATE: "birthDate",
  POSTCODE: "postcode",
  STATE: "state",
  CITY: "city",
  NEIGHBORHOOD: "neighborhood",
  STREET: "street",
  NUMBER: "number",
  COMPLEMENT: "complement"
} as const;

const UploadDataAllowedProductFields = {
  NAME: "productName",
  IDENTIFIER: "productIdentifier",
  PRICE: "price",
  QUANTITY: "quantity",
  CATEGORIES: "categories"
} as const;

const UploadDataAllowedOrderFields = {
  IDENTIFIER: "orderIdentifier",
  STATUS: "orderStatus",
  COUPON_CODE: "couponCode",
  SELLER_EMAIL: "sellerEmail",
  SELLER_NAME: "sellerName",
  STORE_NAME: "storeName",
  STORE_ID: "storeId",
  TOTAL: "total",
  DISCOUNT: "discount",
  SHIPPING: "shipping",
  CREATED_AT: "createdAt"
} as const;

/* ===========================
   CONFIG
=========================== */

// Ler número de linhas do argumento da linha de comando ou usar padrão
const rowsArg = process.argv[2];
const ROWS = rowsArg ? parseInt(rowsArg, 10) : 50000;

if (isNaN(ROWS) || ROWS <= 0) {
  console.error('❌ Erro: Número de linhas inválido. Use um número positivo.');
  console.log('💡 Exemplo: npm run execute -- 2000');
  process.exit(1);
}

const OUTPUT_FILE = path.resolve(process.cwd(), 'upload-data.csv');
const LOCAL_CONFIG_FILE = path.resolve(process.cwd(), 'local_config.json');
const ERROR_RATE = 0.035; // 3.5% de linhas com erro (entre 2% e 5%)

console.log('📝 Arquivo de saída:', OUTPUT_FILE);
console.log('📊 Número de linhas:', ROWS);

/* ===========================
   LEITURA DO LOCAL_CONFIG
=========================== */

function readLocalConfig(): FieldConfig[] {
  const content = fs.readFileSync(LOCAL_CONFIG_FILE, 'utf-8').trim();
  
  try {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    throw new Error('local_config.json deve ser um array');
  } catch (e) {
    console.error('❌ Erro ao ler local_config.json:', e instanceof Error ? e.message : e);
    console.error('💡 Certifique-se de que o arquivo existe e está em formato JSON válido');
    process.exit(1);
  }
}

function parseLocalConfig(configs: FieldConfig[]): {
  mappings: FieldMapping[];
  customFields: CustomField[];
  zoppyToIdentifierMap: Record<string, string>;
} {
  const mappings: FieldMapping[] = [];
  const customFields: CustomField[] = [];
  const zoppyToIdentifierMap: Record<string, string> = {};

  for (const config of configs) {
    if ('identifier' in config && 'zoppyIdentifier' in config) {
      mappings.push(config);
      zoppyToIdentifierMap[config.zoppyIdentifier] = config.identifier;
    } else if ('customField' in config) {
      customFields.push(config);
    }
  }

  return { mappings, customFields, zoppyToIdentifierMap };
}

/* ===========================
   GERADORES DE DADOS
=========================== */

// DDDs válidos do Brasil
const VALID_DDDS = [
  11, 12, 13, 14, 15, 16, 17, 18, 19, // SP
  21, 22, 24, // RJ
  27, 28, // ES
  31, 32, 33, 34, 35, 37, 38, // MG
  41, 42, 43, 44, 45, 46, // PR
  47, 48, 49, // SC
  51, 53, 54, 55, // RS
  61, // DF
  62, 64, // GO
  63, // TO
  65, 66, // MT
  67, // MS
  68, // AC
  69, // RO
  71, 73, 74, 75, 77, // BA
  79, // SE
  81, 87, // PE
  82, // AL
  83, // PB
  84, // RN
  85, 88, // CE
  86, 89, // PI
  91, 93, 94, // PA
  92, 97, // AM
  95, // RR
  96, // AP
  98, 99  // MA
];

function generateInvalidPhone(): string {
  // Gera telefones inválidos de várias formas
  const invalidTypes = [
    () => faker.string.numeric(10), // Sem formatação
    () => `${faker.string.numeric(2)}-${faker.string.numeric(9)}`, // Formato errado
    () => faker.string.alphanumeric(11), // Com letras
    () => faker.string.numeric(7), // Muito curto
    () => faker.string.numeric(15), // Muito longo
    () => '', // Vazio
  ];
  return faker.helpers.arrayElement(invalidTypes)();
}

function generateCustomer(hasError: boolean) {
  const ddd = faker.helpers.arrayElement(VALID_DDDS);
  const firstDigit = faker.helpers.arrayElement([9, 8, 7]);
  const restDigits = faker.string.numeric(8);
  const phone = hasError 
    ? generateInvalidPhone()
    : `(${ddd}) ${firstDigit}${restDigits.substring(0, 4)}-${restDigits.substring(4)}`;

  return {
    [UploadDataAllowedCustomerFields.NAME]: faker.person.fullName(),
    [UploadDataAllowedCustomerFields.PHONE]: phone,
    [UploadDataAllowedCustomerFields.EMAIL]: faker.internet.email().toLowerCase(),
    [UploadDataAllowedCustomerFields.BIRTHDATE]: faker.date
      .birthdate({ min: 18, max: 75, mode: 'age' })
      .toISOString()
      .split('T')[0],
    [UploadDataAllowedCustomerFields.POSTCODE]: faker.location.zipCode('#####-###'),
    [UploadDataAllowedCustomerFields.STATE]: faker.location.state(),
    [UploadDataAllowedCustomerFields.CITY]: faker.location.city(),
    [UploadDataAllowedCustomerFields.NEIGHBORHOOD]: faker.location.street(),
    [UploadDataAllowedCustomerFields.STREET]: faker.location.streetAddress(),
    [UploadDataAllowedCustomerFields.NUMBER]: faker.number.int({ min: 1, max: 9999 }).toString(),
    [UploadDataAllowedCustomerFields.COMPLEMENT]:
      faker.helpers.maybe(() => faker.location.secondaryAddress(), { probability: 0.3 }) ?? ''
  };
}

function generateProduct() {
  return {
    [UploadDataAllowedProductFields.NAME]: faker.commerce.productName(),
    [UploadDataAllowedProductFields.IDENTIFIER]: faker.string.uuid(),
    [UploadDataAllowedProductFields.PRICE]: faker.commerce.price({ min: 10, max: 1500, dec: 2 }),
    [UploadDataAllowedProductFields.QUANTITY]: faker.number.int({ min: 1, max: 5 }),
    [UploadDataAllowedProductFields.CATEGORIES]: faker.commerce.department()
  };
}

function generateOrder(productPrice: number, quantity: number, hasError: boolean) {
  const subtotal = productPrice * quantity;

  const discount =
    faker.helpers.maybe(
      () => faker.number.float({ min: 5, max: 50, fractionDigits: 2 }),
      { probability: 0.4 }
    ) ?? 0;

  const shipping = faker.number.float({ min: 10, max: 80, fractionDigits: 2 });

  return {
    [UploadDataAllowedOrderFields.IDENTIFIER]: hasError ? '' : faker.string.uuid(),
    [UploadDataAllowedOrderFields.STATUS]: faker.helpers.arrayElement([
      'paid',
      'pending',
      'canceled',
      'shipped',
      'delivered'
    ]),
    [UploadDataAllowedOrderFields.COUPON_CODE]:
      faker.helpers.maybe(
        () => faker.string.alphanumeric(8).toUpperCase(),
        { probability: 0.3 }
      ) ?? '',
    [UploadDataAllowedOrderFields.SELLER_EMAIL]: faker.internet.email().toLowerCase(),
    [UploadDataAllowedOrderFields.SELLER_NAME]: faker.person.fullName(),
    [UploadDataAllowedOrderFields.STORE_NAME]: faker.company.name(),
    [UploadDataAllowedOrderFields.STORE_ID]: faker.string.uuid(),
    [UploadDataAllowedOrderFields.TOTAL]: (subtotal - discount + shipping).toFixed(2),
    [UploadDataAllowedOrderFields.DISCOUNT]: discount.toFixed(2),
    [UploadDataAllowedOrderFields.SHIPPING]: shipping.toFixed(2),
    [UploadDataAllowedOrderFields.CREATED_AT]: faker.date.past({ years: 1 }).toISOString().split('T')[0]
  };
}

function generateCustomField(customField: CustomField['customField']): string | number {
  switch (customField.valueType) {
    case 'NUMBER':
      return faker.number.int({ min: 0, max: 10000 });
    case 'STRING':
      return faker.lorem.words({ min: 1, max: 5 });
    case 'DATE':
      return faker.date.past({ years: 2 }).toISOString().split('T')[0];
    case 'BOOLEAN':
      return faker.datatype.boolean() ? 'true' : 'false';
    default:
      return '';
  }
}

function generateCustomFields(customFields: CustomField[]): Record<string, string | number> {
  const result: Record<string, string | number> = {};
  for (const field of customFields) {
    result[field.customField.name] = generateCustomField(field.customField);
  }
  return result;
}

/* ===========================
   EXECUÇÃO
=========================== */

async function generateCsv() {
  console.log('📖 Lendo local_config.json...');
  const configs = readLocalConfig();
  const { mappings, customFields, zoppyToIdentifierMap } = parseLocalConfig(configs);
  
  console.log(`✅ ${mappings.length} campos mapeados encontrados`);
  console.log(`✅ ${customFields.length} custom fields encontrados`);
  
  // Função para converter dados de zoppyIdentifier para identifier
  function mapDataToIdentifiers(data: Record<string, any>): Record<string, any> {
    const mapped: Record<string, any> = {};
    for (const [zoppyId, value] of Object.entries(data)) {
      const identifier = zoppyToIdentifierMap[zoppyId] || zoppyId;
      mapped[identifier] = value;
    }
    return mapped;
  }

  // Criar headers baseados nos identifiers do field_config (nomes das colunas do cliente)
  // e custom fields
  const headers = [
    ...mappings.map(m => ({
      id: m.identifier,
      title: m.identifier
    })),
    ...customFields.map(cf => ({
      id: cf.customField.name,
      title: cf.customField.name
    }))
  ];

  console.log('⚙️ Gerando registros...');

  const csvWriter = createObjectCsvWriter({
    path: OUTPUT_FILE,
    header: headers
  });

  const records: any[] = [];
  let currentRows = 0;
  const totalErrors = Math.floor(ROWS * ERROR_RATE);
  const errorRows = new Set<number>();
  
  // Selecionar aleatoriamente quais linhas terão erro
  while (errorRows.size < totalErrors) {
    errorRows.add(faker.number.int({ min: 0, max: ROWS - 1 }));
  }

  while (currentRows < ROWS) {
    // Quantidade de produtos neste pedido
    const productsInOrder = faker.number.int({ min: 1, max: 5 });

    const orderIdentifier = faker.string.uuid();
    const orderStatus = faker.helpers.arrayElement([
      'completed',
      'canceled',
      'processing',
    ]);

    const sellerEmail = faker.internet.email().toLowerCase();
    const sellerName = faker.person.fullName();
    const storeName = faker.company.name();
    const storeId = faker.string.uuid();
    const createdAt = faker.date.past({ years: 1 }).toISOString().split('T')[0];

    let orderSubtotal = 0;

    // Primeiro gera todos os produtos pra calcular total
    const products = Array.from({ length: productsInOrder }).map(() => {
      const product = generateProduct();
      const price = Number(product[UploadDataAllowedProductFields.PRICE]);
      const quantity = Number(product[UploadDataAllowedProductFields.QUANTITY]);
      orderSubtotal += price * quantity;
      return { product, price, quantity };
    });

    const discount =
      faker.helpers.maybe(
        () => faker.number.float({ min: 5, max: Math.min(50, orderSubtotal), fractionDigits: 2 }),
        { probability: 0.4 }
      ) ?? 0;

    const shipping = faker.number.float({ min: 10, max: 80, fractionDigits: 2 });
    const orderTotal = orderSubtotal - discount + shipping;

    for (const { product } of products) {
      if (currentRows >= ROWS) break;

      // Verificar se esta linha específica deve ter erro
      const hasError = errorRows.has(currentRows);
      // Decidir se o erro será no telefone ou no orderIdentifier
      const errorType = hasError ? faker.helpers.arrayElement(['phone', 'orderIdentifier']) : null;
      
      const customer = generateCustomer(errorType === 'phone');

      const order = generateOrder(
        Number(product[UploadDataAllowedProductFields.PRICE]),
        Number(product[UploadDataAllowedProductFields.QUANTITY]),
        errorType === 'orderIdentifier'
      );

      const customFieldsData = generateCustomFields(customFields);

      // Converter dados de zoppyIdentifier para identifier
      const mappedData = mapDataToIdentifiers({
        ...customer,
        ...product,
        ...order
      });

      records.push({
        ...mappedData,
        ...customFieldsData
      });

      currentRows++;
    }

    if (currentRows > 0 && currentRows % 5000 === 0) {
      console.log(`📊 ${currentRows} linhas geradas`);
    }
  }

  console.log('✍️ Escrevendo CSV...');
  await csvWriter.writeRecords(records);

  console.log('✅ CSV GERADO COM SUCESSO');
  console.log('📄 Arquivo:', OUTPUT_FILE);
  console.log('📈 Total de linhas:', currentRows);
  console.log(`⚠️ Linhas com erro: ${totalErrors} (${(ERROR_RATE * 100).toFixed(1)}%)`);
}

generateCsv().catch(console.error);
