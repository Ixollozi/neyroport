/**
 * Idempotent seed of CMS content from site.ts fallback data.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const newsSeed = [
  {
    slug: "start-uz",
    date: "2026-03-01",
    titleRu: "НейроПорт в Узбекистане",
    titleUz: "NeyroPort Oʻzbekistonda",
    excerptRu:
      "Открываем информационный портал и линию консультаций для пациентов и клиник Узбекистана.",
    excerptUz:
      "Oʻzbekiston bemorlari va klinikalari uchun axborot portali va konsultatsiya liniyasini ochamiz.",
  },
  {
    slug: "tlns-overview",
    date: "2026-02-12",
    titleRu: "Что такое транслингвальная нейростимуляция",
    titleUz: "Translingual neyrostimulyatsiya nima",
    excerptRu: "Краткий обзор метода ТЛНС и областей применения в реабилитации.",
    excerptUz: "TLNS usuli va reabilitatsiyadagi qoʻllanish sohalari haqida qisqacha.",
  },
];

const faqItems = [
  {
    sortOrder: 0,
    qRu: "Как проходит сеанс?",
    qUz: "Seans qanday oʻtadi?",
    aRu: "Языковая пластина размещается на кончике языка. Сеанс длится около 20 минут. Ощущения похожи на лёгкое покалывание.",
    aUz: "Til plastinasi til uchiga qoʻyiladi. Seans taxminan 20 daqiqa. His-tuygʻu engil chaqishga oʻxshaydi.",
  },
  {
    sortOrder: 1,
    qRu: "Можно ли заниматься дома?",
    qUz: "Uyda mashq qilish mumkinmi?",
    aRu: "Да. После инструкции специалиста курс можно проводить дома по рекомендованному протоколу.",
    aUz: "Ha. Mutaxassis yoʻriqnomasidan keyin kursni uyda tavsiya etilgan protokol boʻyicha oʻtkazish mumkin.",
  },
  {
    sortOrder: 2,
    qRu: "Есть ли противопоказания?",
    qUz: "Qarshi koʻrsatmalar bormi?",
    aRu: "Есть. Перед началом необходима консультация специалиста. Мы поможем оценить показания.",
    aUz: "Bor. Boshlashdan oldin mutaxassis konsultatsiyasi kerak. Koʻrsatmalarni baholashga yordam beramiz.",
  },
  {
    sortOrder: 3,
    qRu: "Можно ли взять в аренду?",
    qUz: "Ijaraga olish mumkinmi?",
    aRu: "Да, доступна аренда на курс. Подробности — на странице «Аренда» или у менеджера.",
    aUz: "Ha, kurs uchun ijara mavjud. Tafsilotlar — «Ijara» sahifasida yoki menejerdan.",
  },
];

const doctorReviews = [
  {
    idKey: "serova",
    nameRu: "Серова Анна Александровна",
    nameUz: "Serova Anna Aleksandrovna",
    roleRu:
      "Психолог, преподаватель психологии, врач высшей категории, член международной ассоциации нейрореабилитологов",
    roleUz: "Psixolog, psixologiya o‘qituvchisi, oliy toifali shifokor",
    textRu:
      "Применяю Нейропорт в коррекционной работе с детьми с нарушениями двигательной сферы, вниманием, памятью, речью. На протяжении 4-х лет Нейропорт является великолепным помощником в коррекционной практике...",
    textUz:
      "Harakat, diqqat, xotira va nutq buzilishi boʻlgan bolalar bilan korreksiyada NeyroPortdan foydalanaman. 4 yildan beri ajoyib yordamchi.",
  },
  {
    idKey: "guzenko",
    nameRu: "Гузенко Светлана Борисовна",
    nameUz: "Guzenko Svetlana Borisovna",
    roleRu:
      "Президент Ассоциации Практикующих Логопедов Запорожской, Донецкой и Луганской областей",
    roleUz: "Amaliyotchi logopedlar assotsiatsiyasi prezidenti",
    textRu:
      "Аппарат Нейропорт использую в работе со взрослыми после ЧМТ, инсульта на протяжении 3 лет. А так же в коррекционной работе с детьми с последствиями органических поражений ЦНС для когнитивный, речевой и двигательной реабилитации...",
    textUz:
      "NeyroPort qurilmasini 3 yildan beri bosh miya shikastlanishi va insultdan keyin kattalar bilan, shuningdek MSS organik shikastlari oqibatidagi bolalar bilan ishlataman.",
  },
  {
    idKey: "novikov",
    nameRu: "Новиков Антон Геннадьевич",
    nameUz: "Novikov Anton Gennadyevich",
    roleRu: "Начальник медицинской службы в реабилитационном центре “ЭйрМЕД”",
    roleUz: "Reabilitatsiya markazi tibbiy xizmati boshligʻi",
    textRu:
      "Наш центр профильно занимается электростимуляцией разного уровня воздействия для решения задач по восстановлению движения, поэтому мы обратили внимание на Нейропорт практически сразу...",
    textUz:
      "Markazimiz elektrostimulyatsiya bilan shugʻullanadi. NeyroPortga darhol eʼtibor qaratdik va harakatni tiklash protokollariga kiritdik.",
  },
  {
    idKey: "valiullina",
    nameRu: "Валиуллина Гульнара Владимировна",
    nameUz: "Valiullina Gulnara Vladimirovna",
    roleRu: "Дефектолог, логопед, клинический психолог",
    roleUz: "Defektolog, logoped, klinik psixolog",
    textRu:
      "В нашем центре аппарат используется уже 5 лет. Проводим транслингвальную нейростимуляцию для пациентов всех возрастных групп.",
    textUz:
      "Markazimizda qurilma 5 yildan beri ishlatiladi. Barcha yosh guruhlari uchun translingual neyrostimulyatsiya oʻtkazamiz.",
  },
];

const clientReviews = [
  {
    idKey: "natalya",
    nameRu: "Наталья Сергеевна",
    nameUz: "Natalya Sergeyevna",
    topicRu: "Вестибулярные нарушения, ДЦП, задержка в развитии",
    topicUz: "Vestibulyar buzilishlar, DSS, rivojlanish kechikishi",
    textRu:
      "Вот уже 8 месяцев использую Нейропорт. Эффект есть уже после 1 занятия. Если отслеживать динамику — после каждого сеанса устойчивость возрастает.",
    textUz:
      "8 oydan beri NeyroPort ishlataman. 1 mashqdan keyin ham effekt bor. Dinamikani kuzatsangiz, har seansdan keyin barqarorlik oshadi.",
  },
  {
    idKey: "anna",
    nameRu: "Анна",
    nameUz: "Anna",
    topicRu: "Инсульт",
    topicUz: "Insult",
    textRu:
      "У мамы 86 лет случился инсульт. Подключили Нейропорт в ранней реабилитации — отмечаем прогресс в контакте и двигательной активности.",
    textUz:
      "86 yoshli onamda insult boʻldi. Erta reabilitatsiyada NeyroPort uladik — aloqa va harakatda oʻsishni koʻramiz.",
  },
  {
    idKey: "evgeniya",
    nameRu: "Евгения",
    nameUz: "Yevgeniya",
    topicRu: "Ухудшение состояния из-за стресса",
    topicUz: "Stress tufayli holat yomonlashuvi",
    textRu:
      "После сильного стресса тряслись руки, кружилась голова. Курс с Нейропортом помог вернуть ясность и устойчивость.",
    textUz:
      "Kuchli stressdan keyin qoʻllar titrar, bosh aylardi. NeyroPort kursi aniqlik va barqarorlikni qaytarishga yordam berdi.",
  },
];

const institutions = [
  {
    slug: "rauchfus",
    cityRu: "Санкт-Петербург",
    cityUz: "Sankt-Peterburg",
    nameRu: "Детская городская больница № 19 им. К.А. Раухфуса",
    nameUz: "K.A. Rauxfus nomidagi 19-son bolalar shahar kasalxonasi",
  },
  {
    slug: "fcbn",
    cityRu: "Москва",
    cityUz: "Moskva",
    nameRu: "Федеральный центр мозга и нейротехнологий",
    nameUz: "Federal miya va neyrotexnologiyalar markazi",
  },
  {
    slug: "vma",
    cityRu: "Санкт-Петербург",
    cityUz: "Sankt-Peterburg",
    nameRu: "Военно-медицинская Академия имени С. М. Кирова",
    nameUz: "S.M. Kirov nomidagi Harbiy-tibbiy akademiya",
  },
  {
    slug: "niior",
    cityRu: "Москва",
    cityUz: "Moskva",
    nameRu: "НИИ общей реаниматологии имени В.А. Неговского",
    nameUz: "V.A. Negovskiy nomidagi umumiy reanimatologiya IlMI",
  },
  {
    slug: "burdenko",
    cityRu: "Москва",
    cityUz: "Moskva",
    nameRu: "ГВКГ имени академика Н.Н. Бурденко",
    nameUz: "N.N. Burdenko nomidagi Bosh harbiy klinik gospital",
  },
];

async function main() {
  for (const n of newsSeed) {
    await prisma.newsPost.upsert({
      where: { slug: n.slug },
      create: {
        slug: n.slug,
        date: new Date(n.date),
        titleRu: n.titleRu,
        titleUz: n.titleUz,
        excerptRu: n.excerptRu,
        excerptUz: n.excerptUz,
        published: true,
      },
      update: {},
    });
  }

  const faqCount = await prisma.faqItem.count();
  if (faqCount === 0) {
    for (const f of faqItems) {
      await prisma.faqItem.create({ data: { ...f, published: true } });
    }
  }

  const reviewCount = await prisma.review.count();
  if (reviewCount === 0) {
    let i = 0;
    for (const r of doctorReviews) {
      await prisma.review.create({
        data: {
          kind: "doctor",
          sortOrder: i++,
          photoKey: r.idKey,
          nameRu: r.nameRu,
          nameUz: r.nameUz,
          roleRu: r.roleRu,
          roleUz: r.roleUz,
          textRu: r.textRu,
          textUz: r.textUz,
          published: true,
        },
      });
    }
    i = 0;
    for (const r of clientReviews) {
      await prisma.review.create({
        data: {
          kind: "client",
          sortOrder: i++,
          photoKey: r.idKey,
          nameRu: r.nameRu,
          nameUz: r.nameUz,
          topicRu: r.topicRu,
          topicUz: r.topicUz,
          textRu: r.textRu,
          textUz: r.textUz,
          published: true,
        },
      });
    }
  }

  for (let i = 0; i < institutions.length; i++) {
    const inst = institutions[i];
    await prisma.institution.upsert({
      where: { slug: inst.slug },
      create: { ...inst, sortOrder: i, published: true },
      update: {},
    });
  }

  console.log("Content seed done");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
