import { END, NEXT, NO, YES, type Question } from "./types";

/*
 * Hazır şablonlar. Kimlikler sabit (q1, q2…); oluşturucu açılınca yenileriyle değiştirilir.
 * Her şablon koşullu akışın nasıl kurulduğunu da gösterir.
 */

export type Template = {
  id: string;
  title: string;
  line: string;
  intro: string;
  anonymous: boolean;
  questions: Question[];
};

const q = (p: Partial<Question> & Pick<Question, "id" | "kind" | "title">): Question => ({
  required: true,
  rules: [],
  otherwise: NEXT,
  ...p,
});

export const TEMPLATES: Template[] = [
  {
    id: "nabiz",
    title: "Haftalık nabız",
    line: "Kötü geçtiyse nedenini, iyi geçtiyse en güzel anı sorar.",
    intro: "Bir dakikanı alır. Yanıtların isimsiz.",
    anonymous: true,
    questions: [
      q({
        id: "q1",
        kind: "scale",
        look: "face",
        title: "Bu hafta nasıl geçti?",
        rules: [{ id: "r1", when: { op: "lte", value: 2 }, goto: "q2" }],
        otherwise: "q4",
      }),
      q({
        id: "q2",
        kind: "multi",
        title: "Seni en çok ne zorladı?",
        options: [
          { id: "o1", label: "İş yükü" },
          { id: "o2", label: "Belirsizlik" },
          { id: "o3", label: "Toplantılar" },
          { id: "o4", label: "Araçlar ve ortam" },
        ],
        other: true,
      }),
      q({ id: "q3", kind: "text", title: "Ne olsa daha iyi olurdu?", required: false, otherwise: END }),
      q({ id: "q4", kind: "text", title: "Haftanın en güzel anı neydi?", required: false }),
    ],
  },
  {
    id: "etkinlik",
    title: "Etkinlik geri bildirimi",
    line: "Puan, bir daha katılır mı, katılmazsa neden.",
    intro: "Etkinliği birlikte daha iyi yapalım.",
    anonymous: false,
    questions: [
      q({ id: "q1", kind: "scale", look: "star", title: "Etkinliği nasıl buldun?" }),
      q({
        id: "q2",
        kind: "yesno",
        title: "Bir daha olsa katılır mısın?",
        rules: [{ id: "r1", when: { op: "is", value: YES }, goto: "q4" }],
      }),
      q({ id: "q3", kind: "text", title: "Seni ne vazgeçirir?", required: false }),
      q({ id: "q4", kind: "text", title: "Bir dahakine ne ekleyelim?", required: false }),
    ],
  },
  {
    id: "ogle",
    title: "Öğle yemeği oylaması",
    line: "Tek soru, bugün biter.",
    intro: "",
    anonymous: false,
    questions: [
      q({
        id: "q1",
        kind: "single",
        title: "Bugün öğlen nereye?",
        options: [
          { id: "o1", label: "Kebapçı" },
          { id: "o2", label: "Ev yemekleri" },
          { id: "o3", label: "Pide salonu" },
        ],
        other: true,
      }),
    ],
  },
  {
    id: "toplanti",
    title: "Toplantı sonrası",
    line: "Amacına ulaşmadıysa eksikleri, ulaştıysa formatı sorar.",
    intro: "Toplantıyı iki dakikada değerlendir.",
    anonymous: true,
    questions: [
      q({
        id: "q1",
        kind: "yesno",
        title: "Toplantı amacına ulaştı mı?",
        rules: [{ id: "r1", when: { op: "is", value: NO }, goto: "q2" }],
        otherwise: "q4",
      }),
      q({
        id: "q2",
        kind: "multi",
        title: "Ne eksikti?",
        options: [
          { id: "o1", label: "Gündem belirsizdi" },
          { id: "o2", label: "Çok uzundu" },
          { id: "o3", label: "Doğru kişiler yoktu" },
          { id: "o4", label: "Karar çıkmadı" },
        ],
        other: true,
      }),
      q({ id: "q3", kind: "text", title: "Bir dahakine tek bir şey değişse?", required: false, otherwise: END }),
      q({ id: "q4", kind: "nps", title: "Bu formatı başka ekiplere önerir misin?" }),
    ],
  },
  {
    id: "ilk-ay",
    title: "İlk ayın nasıldı?",
    line: "Yeni gelene ilk ayı sorar; zorlandıysa nerede takıldığını öğrenir.",
    intro: "Aramıza katılalı bir ay oldu. İki dakikanı alır.",
    anonymous: false,
    questions: [
      q({
        id: "q1",
        kind: "scale",
        look: "face",
        title: "İlk ayın genel olarak nasıl geçti?",
        rules: [{ id: "r1", when: { op: "lte", value: 3 }, goto: "q2" }],
        otherwise: "q3",
      }),
      q({
        id: "q2",
        kind: "multi",
        title: "En çok nerede zorlandın?",
        options: [
          { id: "o1", label: "Ne yapacağımı bilmek" },
          { id: "o2", label: "Araçlara alışmak" },
          { id: "o3", label: "Kime soracağımı bilmek" },
          { id: "o4", label: "İş yükü" },
        ],
        other: true,
      }),
      q({ id: "q3", kind: "yesno", title: "Sorduğunda yardım bulabildin mi?" }),
      q({ id: "q4", kind: "text", title: "Yeni gelecek birine ne tavsiye edersin?", required: false }),
    ],
  },
  {
    id: "egitim",
    title: "Eğitim değerlendirmesi",
    line: "İşe yaradı mı, kime önerilir, sıradaki konu ne olsun.",
    intro: "Eğitimi birlikte daha iyi yapalım.",
    anonymous: true,
    questions: [
      q({ id: "q1", kind: "scale", look: "star", title: "Eğitim işine ne kadar yarayacak?" }),
      q({
        id: "q2",
        kind: "single",
        title: "Anlatım temposu nasıldı?",
        options: [
          { id: "o1", label: "Çok hızlıydı" },
          { id: "o2", label: "Tam kıvamındaydı" },
          { id: "o3", label: "Çok yavaştı" },
        ],
      }),
      q({ id: "q3", kind: "nps", title: "Bu eğitimi bir arkadaşına önerir misin?" }),
      q({ id: "q4", kind: "text", title: "Sıradaki eğitimin konusu ne olsun?", required: false }),
    ],
  },
  {
    id: "gun-sec",
    title: "Hangi gün uygun?",
    line: "Toplantı ya da etkinlik için en çok kişinin uyduğu günü bulur.",
    intro: "Uyan bütün günleri işaretle.",
    anonymous: false,
    questions: [
      q({
        id: "q1",
        kind: "multi",
        title: "Hangi günler sana uyar?",
        options: [
          { id: "o1", label: "Pazartesi" },
          { id: "o2", label: "Salı" },
          { id: "o3", label: "Çarşamba" },
          { id: "o4", label: "Perşembe" },
          { id: "o5", label: "Cuma" },
        ],
      }),
      q({
        id: "q2",
        kind: "single",
        title: "Hangi saat dilimi daha iyi?",
        options: [
          { id: "o1", label: "Sabah" },
          { id: "o2", label: "Öğleden sonra" },
          { id: "o3", label: "Mesai sonrası" },
        ],
      }),
    ],
  },
  {
    id: "calisma-duzeni",
    title: "Çalışma düzeni",
    line: "Ofis mi uzaktan mı; uzaktan diyene hangi günleri sorar.",
    intro: "Düzeni birlikte kuralım.",
    anonymous: false,
    questions: [
      q({
        id: "q1",
        kind: "single",
        title: "Nasıl çalışmak sana daha iyi gelir?",
        options: [
          { id: "o1", label: "Hep ofiste" },
          { id: "o2", label: "Karma" },
          { id: "o3", label: "Hep uzaktan" },
        ],
        rules: [{ id: "r1", when: { op: "is", value: "o1" }, goto: "q3" }],
      }),
      q({
        id: "q2",
        kind: "multi",
        title: "Hangi günler uzaktan çalışmak istersin?",
        options: [
          { id: "o1", label: "Pazartesi" },
          { id: "o2", label: "Salı" },
          { id: "o3", label: "Çarşamba" },
          { id: "o4", label: "Perşembe" },
          { id: "o5", label: "Cuma" },
        ],
      }),
      q({ id: "q3", kind: "text", title: "Ofiste neyin değişmesini isterdin?", required: false }),
    ],
  },
  {
    id: "proje-kapanis",
    title: "Proje kapanışı",
    line: "Ne iyi gitti, ne aksadı, bir dahakine neyi farklı yaparız.",
    intro: "Proje bitti; dersleri unutmadan yazalım.",
    anonymous: false,
    questions: [
      q({
        id: "q1",
        kind: "scale",
        look: "face",
        title: "Bu projede çalışmak nasıldı?",
        rules: [{ id: "r1", when: { op: "lte", value: 2 }, goto: "q3" }],
      }),
      q({ id: "q2", kind: "text", title: "En iyi giden şey neydi?", required: false }),
      q({
        id: "q3",
        kind: "multi",
        title: "Neler aksadı?",
        options: [
          { id: "o1", label: "Kapsam sık değişti" },
          { id: "o2", label: "Süre yetmedi" },
          { id: "o3", label: "İletişim kopuktu" },
          { id: "o4", label: "Test geç başladı" },
        ],
        other: true,
        required: false,
      }),
      q({ id: "q4", kind: "text", title: "Bir dahakine tek bir şeyi farklı yapsak?", required: false }),
    ],
  },
  {
    id: "yonetici",
    title: "Yöneticine geri bildirim",
    line: "İsimsiz; dinlenmediğini düşünene neyin değişmesi gerektiğini sorar.",
    intro: "Yanıtların isimsiz. Yöneticin yalnızca toplu sonucu görür.",
    anonymous: true,
    questions: [
      q({
        id: "q1",
        kind: "scale",
        look: "star",
        title: "Yöneticin seni ne kadar dinliyor?",
        rules: [{ id: "r1", when: { op: "lte", value: 2 }, goto: "q2" }],
        otherwise: "q3",
      }),
      q({ id: "q2", kind: "text", title: "Neyin değişmesini isterdin?", required: false, otherwise: "q4" }),
      q({ id: "q3", kind: "text", title: "En çok neyi doğru yapıyor?", required: false }),
      q({ id: "q4", kind: "yesno", title: "İşinle ilgili yeterince geri bildirim alıyor musun?" }),
    ],
  },
];

export const BLANK: Question[] = [
  q({
    id: "q1",
    kind: "single",
    title: "",
    options: [
      { id: "o1", label: "" },
      { id: "o2", label: "" },
    ],
  }),
];
