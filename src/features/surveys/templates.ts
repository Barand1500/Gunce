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
