/**
 * Karar defteri: konuşmada verilen kararlar mühürlenir, projenin sayfasında bir zaman çizelgesinde birikir.
 * "Biz öyle konuşmamış mıydık?" tartışmalarını bitirir.
 */
export type Decision = {
  id: string;
  /** Bağlı proje; yoksa genel karar (yalnızca sohbetteki mesajda görünür) */
  projectId?: string;
  /** Kararın kendisi: mesajın metni ya da mühürleyenin netleştirdiği hâli */
  text: string;
  /** Sohbetten mühürlendiyse: konuşma ve mesaj */
  threadId?: string;
  messageId?: string;
  /** Konuşmanın üyeleri (sohbete dönüş bağlantısı yalnızca üyelere gösterilir) */
  threadMemberIds?: string[];
  /** Kararı veren (mesajın yazarı ya da doğrudan yazıldıysa yazan) */
  authorId: string;
  /** Mühürleyen */
  markedBy: string;
  /** Kararın verildiği an (mesajın zamanı) */
  decidedAt: string;
  markedAt: string;
};

/** Seçicide gösterilen proje özeti */
export type DecisionProject = { id: string; name: string; color: number; customColor?: string };
