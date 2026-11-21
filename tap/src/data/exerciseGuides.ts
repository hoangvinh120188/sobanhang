// Hướng dẫn chữ cho từng bài tập: cách làm, hít thở, lỗi hay gặp.
// Khóa là `id` trong `exercises.ts`. Bài chưa có hướng dẫn thì không có khóa ở đây.

export interface ExerciseGuide {
  /** 4–6 bước, câu ngắn. */
  steps: string[];
  /** 2–3 câu: lúc nào hít vào, lúc nào thở ra. */
  breathing: string;
  /** 2–3 lỗi hay gặp. */
  mistakes: string[];
}

export const EXERCISE_GUIDES: Record<string, ExerciseGuide> = {
  'Barbell_Bench_Press_-_Medium_Grip': {
    steps: [
      'Nằm ngửa trên ghế phẳng, hai bàn chân đặt vững trên sàn, mắt nhìn thẳng dưới thanh tạ.',
      'Nắm thanh tạ rộng hơn vai một chút, cổ tay giữ thẳng.',
      'Nhấc tạ khỏi giá, giữ tạ ngay trên khớp vai.',
      'Hít vào, hạ tạ từ từ xuống chạm nhẹ giữa ngực, khuỷu tay mở khoảng 45–70 độ so với thân.',
      'Thở ra, đẩy tạ thẳng lên về vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi hạ tạ xuống ngực, thở ra khi đẩy tạ lên. Tạ nặng thì hít sâu, gồng bụng giữ hơi ngắn lúc qua đoạn khó rồi thở ra. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Dang khuỷu tay ngang 90 độ so với thân, dễ đau vai.',
      'Ưỡn lưng quá mức hoặc nhấc mông khỏi ghế khi đẩy.',
      'Thả tạ rơi đập vào ngực thay vì hạ có kiểm soát.',
    ],
  },
  'Barbell_Incline_Bench_Press_-_Medium_Grip': {
    steps: [
      'Nằm ngửa trên ghế dốc lên khoảng 30–45 độ, hai chân đặt chắc trên sàn.',
      'Nắm thanh tạ rộng hơn vai một chút, cổ tay giữ thẳng.',
      'Nhấc tạ ra khỏi giá, giữ thẳng tay phía trên ngực trên.',
      'Hít vào, hạ tạ từ từ chạm nhẹ vào phần ngực trên, khuỷu tay mở khoảng 45–60 độ.',
      'Thở ra, đẩy tạ thẳng lên về vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi hạ tạ xuống ngực trên, thở ra khi đẩy tạ lên. Tạ nặng thì hít sâu gồng bụng giữ hơi ngắn qua đoạn khó rồi thở ra. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Chỉnh ghế quá dốc làm lực ăn nhiều vào vai thay vì ngực trên.',
      'Nhấc mông hoặc ưỡn lưng quá đà làm sai góc tác động.',
      'Dang khuỷu tay ngang vuông góc với thân gây áp lực xấu lên khớp vai.',
    ],
  },
  Decline_Barbell_Bench_Press: {
    steps: [
      'Nằm cố định chân vào đệm của ghế dốc xuống khoảng 15–30 độ.',
      'Nắm thanh tạ rộng hơn vai một chút, cổ tay giữ thẳng.',
      'Nhấc tạ khỏi giá, giữ tạ thẳng trên khớp vai và ngực dưới.',
      'Hít vào, hạ tạ có kiểm soát chạm nhẹ vào phần ngực dưới.',
      'Thở ra, dùng cơ ngực đẩy tạ dứt khoát lên vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi hạ tạ xuống ngực dưới, thở ra khi đẩy tạ lên. Giữ nhịp thở đều đặn và không nín thở quá lâu ở tư thế dốc ngược. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Không khóa chặt chân vào đệm giữ khiến cơ thể bị trượt.',
      'Hạ tạ quá cao lên phía cổ thay vì ngực dưới.',
      'Khóa cứng khớp khuỷu tay đột ngột ở điểm cao nhất.',
    ],
  },
  Dumbbell_Bench_Press: {
    steps: [
      'Ngồi trên ghế phẳng với hai quả tạ đơn đặt trên đùi, rồi ngả lưng nằm xuống ghế.',
      'Nâng hai tạ lên trên ngực, khuỷu tay mở khoảng 45–70 độ so với thân.',
      'Hít vào, hạ tạ từ từ sang hai bên ngực đến khi cảm thấy ngực căng nhẹ.',
      'Giữ cổ tay thẳng và cẳng tay luôn vuông góc với mặt sàn.',
      'Thở ra, dùng cơ ngực đẩy tạ thẳng lên trên mà không đập hai tạ vào nhau.',
    ],
    breathing:
      'Hít vào khi hạ tạ sang hai bên ngực, thở ra khi đẩy tạ lên cao. Tạ nặng có thể hít sâu gồng bụng khi hạ rồi thở ra sau khi vượt qua điểm nặng nhất. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Đập mạnh hai quả tạ vào nhau ở đỉnh động tác làm mất độ căng cơ.',
      'Hạ tạ quá sâu khiến vai bị kéo căng quá mức.',
      'Cong cổ tay để tạ đè gập khớp cổ tay.',
    ],
  },
  Incline_Dumbbell_Press: {
    steps: [
      'Ngồi trên ghế dốc lên khoảng 30–45 độ, đặt hai quả tạ trên đùi.',
      'Ngả lưng tựa chắc vào ghế, dùng đùi hỗ trợ đưa hai tạ lên sát ngực trên.',
      'Hít vào, hạ tạ từ từ sang hai bên ngực trên, giữ cẳng tay vuông góc với sàn.',
      'Thở ra, đẩy tạ thẳng lên theo đường vòng cung nhẹ hướng vào giữa.',
      'Dừng một giây ở đỉnh rồi hạ tạ chậm rãi lặp lại.',
    ],
    breathing:
      'Hít vào khi hạ tạ xuống hai bên ngực trên, thở ra khi đẩy tạ lên cao. Giữ nhịp thở nhịp nhàng theo từng lần đẩy để giữ áp lực lồng ngực ổn định. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Ghế dốc quá cao biến bài tập thành bài đẩy vai.',
      'Khuỷu tay bẻ quặt ra sau hoặc mở ngang bằng vai.',
      'Thả tạ rơi tự do khi hạ xuống làm giảm kích thích ngực.',
    ],
  },
  Decline_Dumbbell_Bench_Press: {
    steps: [
      'Móc chân chắc chắn vào đệm giữ của ghế dốc xuống, hai tay cầm tạ đơn đặt trên đùi.',
      'Từ từ nằm ngả lưng xuống ghế, đưa tạ về vị trí ngang ngực dưới.',
      'Hít vào, hạ tạ có kiểm soát sang hai bên ngực dưới.',
      'Thở ra, siết cơ ngực đẩy hai quả tạ thẳng lên cao.',
      'Hạ tạ an toàn bằng cách đặt tạ về đùi trước khi ngồi dậy.',
    ],
    breathing:
      'Hít vào khi hạ tạ xuống hai bên ngực dưới, thở ra khi đẩy tạ lên. Thở đều và nhịp nhàng, tránh nín thở lâu gây dồn máu lên đầu. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Ngồi dậy đột ngột khi đang cầm tạ nặng dễ gây choáng váng.',
      'Để tạ lệch hướng về phía bụng hoặc quá cao về phía cổ.',
      'Đẩy tạ vội vàng và không kiểm soát lúc hạ tạ.',
    ],
  },
  Dumbbell_Flyes: {
    steps: [
      'Nằm ngửa trên ghế phẳng, hai tay cầm tạ đơn giơ thẳng trên ngực, lòng bàn tay hướng vào nhau.',
      'Hơi cong nhẹ khớp khuỷu tay và cố định góc cong này suốt bài.',
      'Hít vào, mở rộng hai cánh tay sang hai bên theo đường vòng cung đến khi ngực căng.',
      'Thở ra, dùng cơ ngực khép hai cánh tay về lại vị trí trên ngực.',
      'Siết cơ ngực trong một nhịp ở đỉnh trước khi tiếp tục.',
    ],
    breathing:
      'Hít vào khi mở rộng hai tay sang bên để căng ngực, thở ra khi ép hai tay về giữa. Thở đều đặn và chậm rãi, tránh nín thở khi tập tạ đơn cô lập.',
    mistakes: [
      'Thẳng đơ cánh tay làm khớp khuỷu tay chịu toàn bộ tải trọng.',
      'Hạ tạ quá sâu xuống dưới mặt phẳng ghế gây rách hoặc đau khớp vai.',
      'Biến động tác ép ngực thành động tác đẩy tạ ngực.',
    ],
  },
  Incline_Dumbbell_Flyes: {
    steps: [
      'Nằm trên ghế dốc lên khoảng 30 độ, hai tay cầm tạ đơn giơ thẳng phía trên ngực trên.',
      'Hai lòng bàn tay hướng vào nhau, khuỷu tay giữ hơi cong nhẹ tự nhiên.',
      'Hít vào, từ từ mở rộng hai tay sang hai bên theo hình vòng cung.',
      'Hạ tạ đến khi cảm nhận phần cơ ngực trên căng vừa phải.',
      'Thở ra, gồng cơ ngực ép hai cánh tay trở lại vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi mở tay sang hai bên, thở ra khi ép tạ lên về giữa. Giữ nhịp thở chậm rãi theo chuyển động có kiểm soát của tạ.',
    mistakes: [
      'Độ dốc ghế quá cao làm dồn áp lực vào khớp vai trước.',
      'Gập khuỷu tay quá nhiều biến bài banh ngực thành bài đẩy tạ.',
      'Hạ tay giật cục làm mất kiểm soát điểm rơi của tạ.',
    ],
  },
  Decline_Dumbbell_Flyes: {
    steps: [
      'Khóa chặt hai chân vào đệm của ghế dốc xuống, nằm ngửa lưng chạm mặt ghế.',
      'Cầm hai quả tạ đơn giơ thẳng trên ngực dưới, lòng bàn tay hướng vào nhau.',
      'Khuỷu tay cong nhẹ và giữ nguyên góc cong này.',
      'Hít vào, mở rộng hai tay sang hai bên một cách chậm rãi đến khi ngực dưới căng nhẹ.',
      'Thở ra, dùng cơ ngực ép hai cánh tay hướng về lại vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi mở rộng cánh tay hạ tạ, thở ra khi ép hai tạ về lại vị trí giữa ngực. Giữ nhịp thở nhịp nhàng, không nín thở ở tư thế dốc ngược.',
    mistakes: [
      'Hạ tạ quá sâu vượt qua tầm vận động an toàn của vai.',
      'Duỗi thẳng đơ cánh tay gây đau khớp khuỷu.',
      'Dùng đà vung tạ thay vì dùng cơ ngực kiểm soát chuyển động.',
    ],
  },
  Machine_Bench_Press: {
    steps: [
      'Chỉnh độ cao ghế sao cho tay cầm ngang tầm giữa ngực.',
      'Ngồi sát lưng và đầu vào đệm tựa, hai chân đặt bằng phẳng trên sàn.',
      'Nắm chắc tay cầm, mắt nhìn thẳng về phía trước.',
      'Thở ra, đẩy tay cầm về phía trước đến khi tay gần thẳng hết nhưng không khóa khớp.',
      'Hít vào, từ từ lùi tay về vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi đẩy máy về phía trước, hít vào khi hạ máy lùi về sau. Giữ nhịp thở đều theo từng lượt đẩy.',
    mistakes: [
      'Chỉnh ghế quá cao hoặc quá thấp làm tay cầm lệch khỏi vị trí ngực.',
      'Khóa cứng khớp khuỷu tay ở điểm đẩy xa nhất.',
      'Nhấc vai hoặc ưỡn lưng rời khỏi đệm tựa khi đẩy nặng.',
    ],
  },
  Leverage_Incline_Chest_Press: {
    steps: [
      'Chỉnh ghế máy sao cho tay nắm ngang tầm ngực trên.',
      'Ngồi tựa chắc lưng và mông vào ghế, hai chân chống vững trên sàn.',
      'Nắm chặt tay cầm của máy, siết nhẹ bả vai ra sau.',
      'Thở ra, dùng cơ ngực trên đẩy cần máy lên cao về phía trước.',
      'Hít vào, hạ cần máy xuống từ từ đến khi ngực trên căng nhẹ.',
    ],
    breathing:
      'Thở ra khi đẩy cần máy lên cao, hít vào khi hạ cần máy trở về. Thở đều theo nhịp máy, giữ lồng ngực mở tự nhiên.',
    mistakes: [
      'Nhô vai về phía trước khi đẩy thay vì giữ bả vai áp sát đệm.',
      'Thả rơi tạ máy làm thanh tạ va chạm mạnh vào điểm tựa.',
      'Gồng cổ quá mức khiến mỏi cơ cổ và gáy.',
    ],
  },
  Leverage_Decline_Chest_Press: {
    steps: [
      'Ngồi vào máy, cố định đùi dưới đệm giữ nếu có, lưng áp sát đệm tựa.',
      'Nắm tay cầm của máy ngang tầm ngực dưới.',
      'Thở ra, đẩy tay cầm máy chéo xuống phía trước đến khi tay gần thẳng.',
      'Cảm nhận cơ ngực dưới siết chặt trong một nhịp ngắn.',
      'Hít vào, lùi tay có kiểm soát về lại vị trí bắt đầu.',
    ],
    breathing:
      'Thở ra khi đẩy tay cầm máy ra xa, hít vào khi lùi tay trở về vị trí cũ. Duy trì nhịp thở ổn định, không nín thở.',
    mistakes: [
      'Rời lưng khỏi đệm tựa để dồn cả thân người vào lực đẩy.',
      'Khóa khớp khuỷu tay đột ngột khi duỗi thẳng tay.',
      'Không kiểm soát pha hạ tạ làm tạ kéo giật khớp vai.',
    ],
  },
  Cable_Iron_Cross: {
    steps: [
      'Chỉnh hai ròng rọc cáp lên vị trí cao nhất, gắn tay cầm đơn vào hai bên.',
      'Đứng vào giữa máy, hai tay nắm tay cầm, bước một chân lên trước để giữ thăng bằng.',
      'Hai tay dang ngang hơi chếch về trước, khuỷu tay cong nhẹ.',
      'Thở ra, kéo hai tay xuống chéo qua trước hông theo hình vòng cung.',
      'Hít vào, từ từ đưa hai tay mở rộng trở lại vị trí ngang vai.',
    ],
    breathing:
      'Thở ra khi kéo hai tay xuống ép trước thân người, hít vào khi mở tay về lại hai bên. Giữ nhịp thở đều đặn và nhịp nhàng.',
    mistakes: [
      'Đong đưa thân người để lấy đà kéo cáp.',
      'Duỗi thẳng đơ khớp khuỷu gây căng khớp tay.',
      'Kéo cáp giật cục không kiểm soát làm mất thăng bằng cơ thể.',
    ],
  },
  Low_Cable_Crossover: {
    steps: [
      'Chỉnh hai ròng rọc cáp xuống vị trí thấp nhất sát sàn, gắn tay cầm đơn.',
      'Đứng giữa hai máy, hai tay nắm tay cầm, lòng bàn tay hướng lên phía trước.',
      'Bước một chân lên trước tạo thế đứng vững, khuỷu tay hơi cong nhẹ.',
      'Thở ra, kéo hai tay hướng lên trên và vào giữa ngực theo hình vòng cung.',
      'Hít vào, từ từ hạ hai tay trở lại vị trí thấp ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo cáp từ dưới lên trước ngực, hít vào khi hạ cáp trở về vị trí ban đầu. Thở đều và giữ ngực luôn ưỡn mở.',
    mistakes: [
      'Gập khuỷu tay quá nhiều biến bài ép cáp thành bài cuốn tay trước.',
      'Ngả người ra sau lấy đà khi kéo tạ lên.',
      'Để tạ kéo rơi tự do ở pha hạ làm giật khớp vai.',
    ],
  },
  Pushups: {
    steps: [
      'Chống hai tay xuống sàn rộng hơn vai một chút, ngón tay hướng về trước.',
      'Duỗi thẳng chân ra sau, chống bằng mũi chân, gồng bụng và mông cho người thẳng từ đầu đến gót.',
      'Hít vào, gập khuỷu tay hạ người xuống đến khi ngực gần chạm sàn.',
      'Giữ khuỷu tay khép khoảng 45 độ so với thân, không dang ngang.',
      'Thở ra, đẩy người thẳng lên về tư thế ban đầu.',
    ],
    breathing:
      'Hít vào bằng mũi khi hạ người xuống, thở ra bằng miệng khi đẩy lên. Giữ nhịp thở đều theo từng lần, không nín thở.',
    mistakes: [
      'Võng lưng cho bụng chạm sàn trước, hoặc chổng mông quá cao.',
      'Dang khuỷu tay ngang 90 độ, dễ đau vai và cổ tay.',
      'Chỉ cúi đầu xuống thay vì hạ cả người.',
    ],
  },
  'Dips_-_Chest_Version': {
    steps: [
      'Nắm chắc hai thanh xà kép, nhảy nhẹ đẩy thẳng người lên trên xà.',
      'Nghiêng thân trên về phía trước khoảng 30 độ, co nhẹ đầu gối.',
      'Hít vào, gập khuỷu tay hạ người xuống đến khi ngực cảm thấy căng vừa phải.',
      'Giữ khuỷu tay hơi mở sang hai bên một chút để lực tập trung vào cơ ngực.',
      'Thở ra, dùng cơ ngực đẩy mạnh người trở lại vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi gập khuỷu hạ người xuống, thở ra khi đẩy người thẳng lên. Động tác nặng có thể hít sâu gồng nhẹ bụng khi hạ rồi thở dứt khoát khi đẩy lên.',
    mistakes: [
      'Giữ người quá thẳng đứng làm lực chuyển hết sang cơ tay sau.',
      'Hạ người quá sâu làm căng giãn quá mức và tổn thương khớp vai.',
      'Lắc lư đung đưa chân để lấy đà đẩy người lên.',
    ],
  },
  Pullups: {
    steps: [
      'Treo người trên xà đơn, hai tay nắm xà rộng hơn vai, lòng bàn tay hướng ra phía trước.',
      'Ưỡn nhẹ ngực, kéo nhẹ bả vai xuống để kích hoạt cơ lưng xô.',
      'Thở ra, dùng cơ lưng kéo người lên đến khi cằm vượt qua thanh xà.',
      'Giữ lại nửa giây ở điểm cao nhất, siết chặt cơ lưng.',
      'Hít vào, hạ người từ từ có kiểm soát về lại vị trí treo người ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo người lên xà, hít vào khi hạ người xuống. Thở đều theo từng lần kéo, tránh nín thở gây hụt hơi.',
    mistakes: [
      'Đung đưa người hoặc vung chân để lấy đà kéo lên.',
      'Không kéo hết tầm khiến cằm chưa qua xà hoặc không duỗi tay kiểm soát khi hạ.',
      'Rụt vai lên tai làm mỏi cơ cổ thay vì dùng cơ lưng xô.',
    ],
  },
  'Chin-Up': {
    steps: [
      'Nắm thanh xà đơn với lòng bàn tay hướng về phía mặt, hai tay rộng bằng vai.',
      'Treo người thẳng, ưỡn ngực nhẹ và siết cơ bụng.',
      'Thở ra, kéo người lên bằng cách gập khuỷu tay và kéo cơ xô xuống.',
      'Kéo đến khi cằm vượt qua thanh xà, cảm nhận cơ xô và tay trước siết chặt.',
      'Hít vào, hạ người chậm rãi trở về tư thế ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo thân người lên xà, hít vào khi hạ người xuống sàn. Giữ nhịp thở ổn định theo từng lượt kéo.',
    mistakes: [
      'Thả rơi người tự do ở pha hạ làm giật khớp vai và khuỷu tay.',
      'Đá chân về trước để lấy đà thay vì dùng sức kéo của thân trên.',
      'Cổ gập ngửa cố rướn cằm qua xà thay vì kéo bằng ngực.',
    ],
  },
  'Wide-Grip_Lat_Pulldown': {
    steps: [
      'Ngồi vào máy kéo xô, chỉnh đệm giữ đùi vừa khít để cố định chân.',
      'Hai tay nắm thanh kéo rộng hơn vai, lòng bàn tay hướng về phía trước.',
      'Ưỡn nhẹ ngực, ngả thân trên ra sau một góc rất nhỏ khoảng 10–15 độ.',
      'Thở ra, kéo thanh đòn xuống chạm nhẹ vào phần ngực trên, kéo bả vai xuống.',
      'Hít vào, từ từ nhả thanh đòn trở lại vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi kéo thanh đòn xuống ngực, hít vào khi thả thanh đòn lên cao. Thở đều đặn, không nín thở khi kéo.',
    mistakes: [
      'Kéo thanh đòn ra sau gáy dễ gây chấn thương đốt sống cổ và vai.',
      'Ngả người ra sau quá nhiều biến bài kéo xô thành bài chèo lưng.',
      'Thả tạ giật ngược lên khiến khớp vai chịu tải đột ngột.',
    ],
  },
  Underhand_Cable_Pulldowns: {
    steps: [
      'Chỉnh đệm đùi của máy kéo xô, ngồi vững vàng trên ghế.',
      'Nắm thanh kéo với lòng bàn tay hướng vào mặt, hai tay rộng bằng vai.',
      'Ưỡn ngực, giữ lưng thẳng và hơi ngả nhẹ người ra sau.',
      'Thở ra, kéo thanh đòn xuống chạm phần ngực trên, ép sát hai khuỷu tay vào thân.',
      'Hít vào, duỗi tay đưa thanh đòn trở lại vị trí bắt đầu.',
    ],
    breathing:
      'Thở ra khi kéo thanh cáp xuống sát ngực, hít vào khi thả thanh cáp lên trên. Giữ nhịp thở sâu và đều.',
    mistakes: [
      'Dang khuỷu tay quá rộng làm mất tác động vào phần xô dưới.',
      'Dùng đà giật mạnh thân người ra sau để kéo tạ nặng.',
      'Vai bị nhún lên tai ở vị trí cao nhất.',
    ],
  },
  'V-Bar_Pulldown': {
    steps: [
      'Gắn tay cầm chữ V vào móc cáp trên cao của máy kéo xô.',
      'Ngồi vào máy, cố định đùi dưới đệm giữ, hai tay nắm chắc tay cầm chữ V.',
      'Hơi ngả người ra sau một góc nhỏ, ngực ưỡn về trước.',
      'Thở ra, kéo tay cầm xuống chạm vào phần ngực trên, siết chặt cơ lưng.',
      'Hít vào, nhả tay cầm lên cao từ từ đến khi cơ xô được kéo căng.',
    ],
    breathing:
      'Thở ra khi kéo tay cầm chữ V xuống ngực, hít vào khi đưa tay cầm lên cao. Thở nhịp nhàng, kiểm soát hơi thở.',
    mistakes: [
      'Gù lưng khi kéo cáp làm mất tác dụng vào cơ lưng.',
      'Dùng lực cổ tay bẻ gập để kéo thay vì kéo bằng khuỷu tay và xô.',
      'Thả tạ rơi quá nhanh không có lực ghìm cơ.',
    ],
  },
  Bent_Over_Barbell_Row: {
    steps: [
      'Đứng hai chân rộng bằng vai, hai tay nắm thanh tạ đòn rộng bằng vai, lòng bàn tay úp.',
      'Gập người tại hông, giữ lưng thẳng tự nhiên, thân người nghiêng khoảng 45 độ so với sàn.',
      'Gối hơi chùng nhẹ, mắt nhìn chếch về phía trước sàn.',
      'Thở ra, kéo thanh tạ về phía rốn hoặc bụng dưới, ép hai bả vai vào nhau.',
      'Hít vào, hạ tạ từ từ trở lại vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo tạ lên sát bụng, hít vào khi hạ tạ xuống. Với mức tạ nặng, hít sâu gồng bụng giữ lưng thẳng trước khi kéo rồi thở ra ở đỉnh. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Cong lưng dưới khi gập người rất dễ gây chấn thương cột sống.',
      'Đứng thẳng người dần lên và dùng đà giật tạ lên.',
      'Kéo tạ lên quá cao về phía ngực thay vì kéo về bụng dưới.',
    ],
  },
  'Bent_Over_Two-Dumbbell_Row': {
    steps: [
      'Đứng hai chân rộng bằng vai, hai tay cầm hai quả tạ đơn buông dọc thân người.',
      'Đẩy hông ra sau, gập người nghiêng khoảng 45 độ, giữ lưng thẳng suốt động tác.',
      'Hơi chùng nhẹ hai gối, hai tạ thả lỏng tự nhiên hướng xuống sàn.',
      'Thở ra, kéo hai quả tạ lên sát hai bên mạn sườn, ép chặt bả vai.',
      'Hít vào, từ từ hạ hai quả tạ xuống vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo hai tạ đơn lên sát hông, hít vào khi hạ tạ xuống. Thở đều và giữ cơ bụng luôn siết nhẹ để bảo vệ lưng dưới.',
    mistakes: [
      'Gù lưng tôm khi kéo tạ gây đau nhức cột sống thắt lưng.',
      'Xoay vặn thân người khi mỏi thay vì kéo đều hai tay.',
      'Vung tay lấy đà làm mất lực cô lập của cơ lưng.',
    ],
  },
  'Bent_Over_One-Arm_Long_Bar_Row': {
    steps: [
      'Cố định một đầu thanh tạ đòn vào góc tường hoặc khớp nối tạ đòn cắm sàn.',
      'Đứng một bên thanh đòn, chân trước chân sau tạo thế đứng vững vàng.',
      'Gập hông giữ lưng thẳng, một tay nắm lấy đầu thanh đòn phía trước tạ.',
      'Thở ra, dùng cơ xô kéo đầu thanh đòn lên sát mạn sườn bên hông.',
      'Hít vào, hạ tạ chậm rãi trở lại vị trí ban đầu đến khi cơ xô căng nhẹ.',
    ],
    breathing:
      'Thở ra khi kéo thanh tạ lên sát hông, hít vào khi hạ tạ xuống vị trí ban đầu. Thở đều nhịp theo từng bên tay tập.',
    mistakes: [
      'Xoay vặn cả vai và thân người để nhấc thanh đòn lên.',
      'Cong gập lưng dưới khi nghiêng người cầm tạ.',
      'Đứng quá thẳng làm giảm góc tác động vào cơ xô.',
    ],
  },
  'T-Bar_Row_with_Handle': {
    steps: [
      'Lắp tay cầm chữ V dưới thanh đòn T-bar, đứng hai chân kẹp hai bên thanh tạ.',
      'Hạ hông, giữ lưng thẳng nghiêng khoảng 45 độ, hai tay nắm chắc tay cầm.',
      'Thở ra, kéo thanh tạ lên sát bụng, kéo khuỷu tay ra sau và ép bả vai.',
      'Dừng một giây ở đỉnh để siết chặt toàn bộ cơ lưng.',
      'Hít vào, hạ tạ từ từ về vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi kéo tạ lên sát bụng, hít vào khi hạ tạ xuống. Tạ nặng cần hít sâu gồng bụng trước khi kéo để giữ lưng chắc chắn. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Cong tròn lưng dưới khi kéo gây chèn ép đĩa đệm.',
      'Nhún nhảy gối và giật thân trên để mượn đà kéo tạ nặng.',
      'Hạ tạ rơi tự do làm giật cơ lưng dưới.',
    ],
  },
  'Lying_T-Bar_Row': {
    steps: [
      'Nằm úp ngực lên đệm nghiêng của máy chèo tạ T-bar, hai chân tựa chắc chắn.',
      'Hai tay vươn ra nắm lấy tay cầm của máy, lòng bàn tay hướng vào nhau hoặc úp.',
      'Thở ra, dùng cơ lưng kéo tay cầm lên cao, ép sát hai bả vai vào nhau.',
      'Giữ ngực cố định trên đệm, không nhấc ngực lên.',
      'Hít vào, từ từ hạ tay cầm máy trở lại vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo tay cầm lên siết lưng, hít vào khi hạ tay cầm trở về. Giữ nhịp thở đều, lồng ngực áp ổn định trên đệm.',
    mistakes: [
      'Nhấc ngực rời khỏi đệm tựa để lấy đà kéo tạ.',
      'Kéo bằng lực cổ tay thay vì kéo bả vai và khuỷu tay ra sau.',
      'Thả rơi tạ máy đột ngột ở điểm kết thúc.',
    ],
  },
  Elevated_Cable_Rows: {
    steps: [
      'Ngồi vào máy kéo cáp, hai chân đặt lên bàn đạp, đầu gối hơi chùng nhẹ.',
      'Hai tay nắm tay cầm cáp, giữ lưng thẳng vuông góc với mặt sàn.',
      'Thở ra, kéo tay cầm về phía bụng dưới, kéo hai khuỷu tay sát sườn ra sau.',
      'Ép chặt hai bả vai trong một giây ở điểm cuối chuyển động.',
      'Hít vào, từ từ duỗi tay đưa tay cầm trở lại vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo cáp về sát bụng, hít vào khi duỗi tay thả cáp về trước. Thở đều và giữ tư thế ngồi thẳng, không nín thở.',
    mistakes: [
      'Đung đưa ngả người ra sau rồi chúi về trước để lấy đà.',
      'Gù lưng tôm khi duỗi tay đưa cáp về trước.',
      'Nhấc vai lên gáy gây mỏi cổ thay vì dùng cơ lưng.',
    ],
  },
  Leverage_Iso_Row: {
    steps: [
      'Ngồi vào máy kéo xô từng tay, chỉnh ghế sao cho ngực tựa thoải mái vào đệm trước.',
      'Một tay nắm lấy tay cầm máy, giữ lưng thẳng, chân đạp vững trên sàn.',
      'Thở ra, kéo tay cầm về phía sau thân người, ép bả vai một bên lại.',
      'Cảm nhận cơ xô co thắt tối đa ở điểm cuối.',
      'Hít vào, từ từ thả tay cầm máy trở lại vị trí duỗi ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo tay cầm máy về sau, hít vào khi đưa tay trở lại phía trước. Thở đều theo nhịp kéo từng bên tay.',
    mistakes: [
      'Vặn xoay cả thân người sang một bên khi kéo.',
      'Rời ngực khỏi đệm tựa phía trước để giật tạ.',
      'Thả tay về trước quá nhanh làm giật khớp vai.',
    ],
  },
  Leverage_High_Row: {
    steps: [
      'Ngồi vào máy kéo xô góc cao, chỉnh đệm ngực và đệm đùi cho vừa vặn.',
      'Vươn hai tay lên nắm lấy hai tay cầm máy ở phía trên cao.',
      'Thở ra, kéo hai tay cầm chéo xuống về phía ngực, kéo hai khuỷu tay ra sau.',
      'Ép chặt hai bả vai vào nhau ở điểm kéo sâu nhất.',
      'Hít vào, từ từ thả hai tay cầm máy về lại vị trí cao ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo cần máy chéo xuống, hít vào khi thả cần máy lên cao. Thở đều đặn và giữ ngực luôn áp sát đệm.',
    mistakes: [
      'Ngả người ra sau làm sai lệch góc kéo của máy.',
      'Nhún vai lên thay vì ghìm bả vai xuống khi kéo.',
      'Không duỗi hết tầm tay ở pha trả tạ làm giảm độ căng cơ xô.',
    ],
  },
  Inverted_Row: {
    steps: [
      'Đặt thanh đòn ngang trên giá ở độ cao khoảng ngang hông hoặc bụng.',
      'Nằm ngửa dưới thanh đòn, hai tay nắm thanh đòn rộng hơn vai, lòng bàn tay hướng ra ngoài.',
      'Giữ cơ thể thẳng tắp từ gót chân đến đầu, gót chân chống xuống sàn.',
      'Thở ra, dùng cơ lưng kéo ngực lên sát thanh đòn.',
      'Hít vào, từ từ hạ thẳng người trở lại vị trí treo ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo ngực lên sát thanh đòn, hít vào khi hạ người xuống sàn. Duy trì hơi thở nhịp nhàng theo từng lần kéo.',
    mistakes: [
      'Võng hông hoặc gập bụng làm người không giữ được một đường thẳng.',
      'Rụt vai và dùng sức cánh tay kéo thay vì siết bả vai.',
      'Thả người rơi tự do xuống sàn ở pha hạ.',
    ],
  },
  Barbell_Deadlift: {
    steps: [
      'Đứng hai chân rộng bằng hông, mũi chân hơi xoay nhẹ, thanh tạ nằm sát cẳng chân.',
      'Cúi người đẩy hông ra sau, hai tay nắm thanh tạ ở ngoài hai đầu gối.',
      'Hạ mông, giữ lưng thẳng tự nhiên, ngực ưỡn, mắt nhìn chếch về trước sàn.',
      'Hít sâu gồng chặt bụng, đạp mạnh hai chân xuống sàn kéo thanh tạ thẳng lên dọc cẳng chân đến khi đứng thẳng.',
      'Thở ra ở đỉnh, rồi đẩy hông ra sau hạ tạ chạm sàn có kiểm soát.',
    ],
    breathing:
      'Hít sâu và gồng chặt cơ bụng trước khi nhấc tạ khỏi sàn. Giữ hơi qua đoạn kéo nặng rồi thở ra khi đứng thẳng lên. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Cong tròn lưng dưới khi kéo tạ rất nguy hiểm cho cột sống.',
      'Để thanh tạ trôi xa khỏi cẳng chân làm tăng áp lực lên thắt lưng.',
      'Ưỡn người ngả ra sau quá mức ở đỉnh động tác.',
    ],
  },
  Barbell_Shoulder_Press: {
    steps: [
      'Đứng hai chân rộng bằng vai, nắm thanh tạ rộng hơn vai một chút, đặt tạ ngang xương quai xanh.',
      'Gồng chặt cơ bụng, cơ mông và giữ lưng thẳng.',
      'Hít sâu, thở ra và đẩy thanh tạ thẳng qua đầu đến khi hai tay gần thẳng.',
      'Hơi đưa đầu về phía trước một chút khi tạ đã vượt qua trán.',
      'Hít vào, từ từ hạ tạ có kiểm soát trở lại vị trí trước ngực trên.',
    ],
    breathing:
      'Hít sâu gồng bụng trước khi đẩy, thở ra khi tạ đã lên gần điểm cao nhất. Tạ nặng cần nén hơi ngắn qua điểm kẹt rồi thở dứt khoát. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Ưỡn thắt lưng ra sau quá nhiều để đẩy tạ gây đau lưng dưới.',
      'Đẩy tạ chếch về phía trước thay vì đẩy thẳng trục trên đỉnh đầu.',
      'Khóa cứng khớp khuỷu tay quá mạnh ở vị trí trên cùng.',
    ],
  },
  Dumbbell_Shoulder_Press: {
    steps: [
      'Ngồi trên ghế có lưng tựa thẳng đứng, hai tay cầm hai quả tạ đơn đặt ngang tầm tai.',
      'Lưng và đầu tựa sát vào ghế, hai bàn chân đặt vững trên sàn.',
      'Thở ra, dùng cơ vai đẩy hai quả tạ thẳng lên trên đỉnh đầu.',
      'Dừng một giây ở đỉnh mà không đập hai quả tạ vào nhau.',
      'Hít vào, hạ tạ từ từ xuống vị trí ngang tai ban đầu.',
    ],
    breathing:
      'Thở ra khi đẩy hai tạ đơn lên cao, hít vào khi hạ tạ xuống ngang tai. Thở đều và giữ thân người tựa chắc vào ghế.',
    mistakes: [
      'Ưỡn cong lưng rời khỏi tựa lưng của ghế.',
      'Hạ tạ quá sâu xuống dưới vai gây căng thẳng không cần thiết cho khớp vai.',
      'Va đập mạnh hai quả tạ vào nhau ở điểm cao nhất.',
    ],
  },
  Standing_Alternating_Dumbbell_Press: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, hai tay cầm tạ đơn đưa lên ngang tầm vai.',
      'Gồng chắc cơ bụng và mông để giữ thân người ổn định không bị đung đưa.',
      'Thở ra, đẩy một quả tạ thẳng lên qua đầu đến khi tay gần thẳng.',
      'Hít vào, hạ tạ xuống có kiểm soát về lại vị trí ngang vai.',
      'Đổi sang đẩy tay bên kia với cùng động tác và nhịp thở tương tự.',
    ],
    breathing:
      'Thở ra khi đẩy tạ lên cao, hít vào khi hạ tạ xuống vị trí vai. Duy trì nhịp thở luân phiên đều đặn theo từng bên tay.',
    mistakes: [
      'Nghiêng ngả người sang một bên khi đẩy từng tay.',
      'Nhún gối lấy đà thay vì dùng lực cô lập của cơ vai.',
      'Thả rơi tạ nhanh ở pha hạ làm giật khớp vai.',
    ],
  },
  Arnold_Dumbbell_Press: {
    steps: [
      'Ngồi tựa lưng trên ghế dốc đứng, giữ hai quả tạ đơn trước ngực với lòng bàn tay hướng vào thân.',
      'Thở ra, vừa đẩy tạ lên cao vừa xoay cổ tay ra ngoài 180 độ.',
      'Khi tạ lên đến đỉnh đầu, hai lòng bàn tay hướng thẳng ra phía trước.',
      'Hít vào, từ từ hạ tạ xuống đồng thời xoay ngược cổ tay trở lại vị trí ban đầu trước ngực.',
      'Lặp lại chuyển động xoay có kiểm soát theo từng nhịp đẩy.',
    ],
    breathing:
      'Thở ra trong quá trình vừa đẩy vừa xoay tạ lên cao, hít vào khi hạ và xoay tạ trở về. Thở nhịp nhàng, kiểm soát chuyển động xoay chậm rãi.',
    mistakes: [
      'Xoay cổ tay giật cục không đồng bộ với nhịp đẩy của cánh tay.',
      'Hạ tạ rơi tự do làm mất kiểm soát khớp vai.',
      'Dùng tạ quá nặng khiến tư thế xoay bị méo mó, dễ chấn thương.',
    ],
  },
  Machine_Shoulder_Military_Press: {
    steps: [
      'Chỉnh ghế máy sao cho tay nắm ngang tầm vai hoặc tai.',
      'Ngồi áp sát lưng vào đệm tựa, hai bàn chân đặt phẳng trên sàn.',
      'Nắm chắc tay cầm của máy, mắt nhìn thẳng.',
      'Thở ra, đẩy tay cầm máy thẳng lên trên đến khi tay gần duỗi hết.',
      'Hít vào, hạ tay cầm máy xuống chậm rãi trở về vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi đẩy tay cầm máy lên trên, hít vào khi hạ tay cầm trở về. Thở đều theo nhịp chuyển động của máy.',
    mistakes: [
      'Khóa cứng khớp khuỷu tay đột ngột ở điểm cao nhất.',
      'Rời lưng khỏi đệm tựa để rướn người đẩy tạ.',
      'Hạ tạ quá sâu chạm vào giá làm đứt quãng sức căng của cơ vai.',
    ],
  },
  Cable_Shoulder_Press: {
    steps: [
      'Chỉnh hai ròng rọc cáp xuống vị trí thấp nhất, gắn tay cầm đơn vào hai bên.',
      'Đứng hoặc ngồi giữa máy, cầm hai tay cầm đưa lên ngang tầm vai.',
      'Thở ra, dùng cơ vai đẩy hai tay cầm cáp thẳng lên qua đầu.',
      'Giữ lại nửa giây ở đỉnh để cảm nhận cơ vai siết lại.',
      'Hít vào, từ từ hạ tay cầm trở về vị trí ngang vai.',
    ],
    breathing:
      'Thở ra khi đẩy cáp lên trên đỉnh đầu, hít vào khi hạ cáp về ngang vai. Thở đều và nhịp nhàng, giữ thăng bằng tốt.',
    mistakes: [
      'Để dây cáp kéo tay giật lùi về sau làm mất thăng bằng.',
      'Đung đưa người để lấy đà đẩy cáp lên.',
      'Cổ tay bị bẻ cong ra sau khi cầm tay kéo cáp.',
    ],
  },
  Alternating_Deltoid_Raise: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, hai tay cầm hai quả tạ đơn buông trước đùi.',
      'Thở ra, nâng một quả tạ ra trước hoặc sang ngang đến ngang tầm vai với cánh tay hơi cong nhẹ.',
      'Dừng một giây ở vị trí ngang vai để cảm nhận cơ vai co lại.',
      'Hít vào, từ từ hạ tạ về lại vị trí trước đùi.',
      'Đổi sang cánh tay đối diện và thực hiện chuyển động tương tự.',
    ],
    breathing:
      'Thở ra khi nâng tạ lên ngang vai, hít vào khi hạ tạ xuống đùi. Duy trì hơi thở đều theo từng lượt nâng của mỗi tay.',
    mistakes: [
      'Vung lắc thân người ra sau để lấy đà nhấc tạ.',
      'Nâng tạ cao vượt quá tầm vai gây chèn ép khớp vai.',
      'Thẳng đơ cánh tay làm căng thẳng khớp khuỷu.',
    ],
  },
  'Lateral_Raise_-_With_Bands': {
    steps: [
      'Đứng hai chân lên giữa sợi dây kháng lực, hai tay nắm hai đầu dây buông dọc thân.',
      'Đứng thẳng người, gối hơi chùng nhẹ, hai khuỷu tay hơi cong tự nhiên.',
      'Thở ra, dang hai cánh tay sang hai bên đến khi tay ngang tầm vai.',
      'Giữ một nhịp ngắn ở đỉnh để cảm nhận cơ vai bên siết chặt.',
      'Hít vào, hạ hai tay từ từ trở về vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi dang hai tay kéo căng dây sang bên, hít vào khi từ từ hạ tay xuống. Thở đều đặn, không nín thở.',
    mistakes: [
      'Nhún vai lên sát tai khi dang tay làm mỏi cơ cầu vai.',
      'Thả tay rơi nhanh làm dây co giật đột ngột.',
      'Cúi gập người về phía trước khi kéo dây.',
    ],
  },
  'Bent_Over_Low-Pulley_Side_Lateral': {
    steps: [
      'Chỉnh ròng rọc cáp xuống vị trí thấp nhất, đứng một bên máy.',
      'Gập người tại hông giữ lưng thẳng, một tay tựa vào máy, tay kia cầm tay kéo cáp.',
      'Khuỷu tay hơi cong nhẹ tự nhiên, tay cầm cáp buông hướng xuống sàn.',
      'Thở ra, nâng cánh tay sang bên và lên cao đến khi tay ngang song song với sàn.',
      'Hít vào, từ từ hạ tay trở lại vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo tay cầm cáp sang bên lên cao, hít vào khi hạ tay về vị trí ban đầu. Thở đều theo nhịp kéo từng bên vai sau.',
    mistakes: [
      'Xoay vặn toàn bộ thân người để nâng cáp lên.',
      'Gù lưng khi đứng gập người làm mỏi lưng dưới.',
      'Dùng quán tính giật cáp thay vì cô lập cơ vai sau.',
    ],
  },
  Cable_Rear_Delt_Fly: {
    steps: [
      'Chỉnh hai ròng rọc cáp lên ngang tầm mắt hoặc ngang ngực, không gắn tay cầm hoặc gắn tay cầm đơn.',
      'Đứng giữa máy, tay phải bắt chéo nắm dây cáp bên trái, tay trái nắm dây cáp bên phải.',
      'Bước lùi lại một chút, hai tay giơ thẳng về trước, khuỷu tay hơi cong nhẹ.',
      'Thở ra, mở rộng hai cánh tay sang hai bên ra sau, ép cơ vai sau lại.',
      'Hít vào, từ từ đưa hai tay trở lại vị trí bắt chéo trước mặt.',
    ],
    breathing:
      'Thở ra khi mở rộng hai tay ra sau ép vai, hít vào khi đưa hai tay trở lại phía trước. Thở đều và giữ thân người đứng yên.',
    mistakes: [
      'Ưỡn ngực ngả người ra sau để kéo cáp.',
      'Gập khuỷu tay quá nhiều biến bài banh vai thành bài kéo xô.',
      'Nhấc vai lên gáy làm kích hoạt cơ cầu vai thay vì vai sau.',
    ],
  },
  Reverse_Machine_Flyes: {
    steps: [
      'Chỉnh ghế máy sao cho tay cầm ngang tầm vai, ngồi quay mặt áp ngực vào đệm tựa.',
      'Hai tay vươn về trước nắm lấy hai tay cầm máy, khuỷu tay hơi cong nhẹ.',
      'Thở ra, dùng cơ vai sau dang hai cánh tay ra sau theo hình vòng cung.',
      'Siết cơ vai sau và phần lưng trên trong một giây ở điểm mở rộng nhất.',
      'Hít vào, từ từ đưa hai tay trở lại vị trí trước mặt có kiểm soát.',
    ],
    breathing:
      'Thở ra khi mở tay ra sau ép cơ vai sau, hít vào khi đưa tay trở lại phía trước. Thở đều và nhịp nhàng, giữ ngực cố định vào đệm.',
    mistakes: [
      'Rời ngực khỏi đệm tựa để dùng lực thân người giật tạ.',
      'Khóa thẳng cứng hai khớp khuỷu tay.',
      'Chỉnh ghế quá thấp khiến tay nâng cao quá vai gây mỏi cổ.',
    ],
  },
  Upright_Barbell_Row: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, hai tay nắm thanh tạ đòn ở khoảng cách hẹp hơn hoặc bằng vai.',
      'Thanh tạ buông thẳng tự nhiên chạm nhẹ vào đùi trước.',
      'Thở ra, kéo thanh tạ thẳng đứng lên sát thân người đến ngang tầm ngực.',
      'Dẫn đầu chuyển động bằng khuỷu tay, giữ khuỷu tay luôn cao hơn cổ tay.',
      'Hít vào, từ từ hạ thanh tạ trở lại vị trí ban đầu trước đùi.',
    ],
    breathing:
      'Thở ra khi kéo thanh tạ lên ngang ngực, hít vào khi hạ tạ xuống. Thở đều đặn, không nín thở khi kéo tạ.',
    mistakes: [
      'Nắm tay quá hẹp làm chèn ép và đau khớp cổ tay cùng khớp vai.',
      'Đung đưa thân người ra sau để giật tạ lên.',
      'Kéo tạ quá cao lên tận cằm gây chèn ép mỏm cùng vai.',
    ],
  },
  Barbell_Shrug: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, hai tay nắm thanh tạ đòn rộng bằng vai buông trước đùi.',
      'Hai cánh tay giữ thẳng tự nhiên suốt cả bài tập.',
      'Thở ra, dùng cơ cầu vai nhún hai bả vai thẳng lên cao về phía hai tai.',
      'Giữ lại một giây ở điểm cao nhất để siết chặt cơ cầu vai.',
      'Hít vào, hạ vai xuống từ từ trở lại vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi nhún vai lên cao, hít vào khi hạ vai xuống. Với mức tạ nặng, hít sâu giữ hơi ngắn rồi thở ra khi vai lên đỉnh. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Xoay tròn khớp vai khi nhún dễ gây tổn thương khớp vai.',
      'Gập khuỷu tay kéo tạ lên thay vì dùng sức nhún của cơ cầu vai.',
      'Cúi gập đầu về phía trước khi nhún tạ.',
    ],
  },
  Dumbbell_Shrug: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, hai tay cầm hai quả tạ đơn buông dọc hai bên đùi.',
      'Hai cánh tay thả thẳng, lòng bàn tay hướng vào thân người.',
      'Thở ra, nhún hai vai thẳng lên cao hướng về phía hai tai.',
      'Cảm nhận cơ cầu vai siết lại tối đa trong một nhịp ngắn ở đỉnh.',
      'Hít vào, từ từ hạ vai xuống trở lại vị trí kéo giãn ban đầu.',
    ],
    breathing:
      'Thở ra khi nhún vai lên cao, hít vào khi hạ vai xuống. Thở đều đặn và chậm rãi, tránh nín thở.',
    mistakes: [
      'Xoay tròn khớp vai về sau hoặc về trước khi nâng tạ.',
      'Nhún nhảy đầu gối mượn đà để đẩy tạ lên.',
      'Ngửa cổ ra sau hoặc chúi đầu về trước làm căng cơ cổ.',
    ],
  },
  Barbell_Curl: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, hai tay nắm thanh tạ đòn rộng bằng vai, lòng bàn tay ngửa.',
      'Khuỷu tay khép sát hai bên mạn sườn, thanh tạ buông trước đùi.',
      'Thở ra, cuộn thanh tạ lên theo hình vòng cung về phía ngực, giữ khuỷu tay cố định.',
      'Siết chặt cơ bắp tay trước trong một giây ở vị trí cao nhất.',
      'Hít vào, hạ tạ chậm rãi có kiểm soát trở lại vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi cuộn thanh tạ lên, hít vào khi hạ thanh tạ xuống. Thở đều và giữ lưng thẳng, không nín thở.',
    mistakes: [
      'Đung đưa người ra sau để lấy đà nhấc tạ lên.',
      'Đưa khuỷu tay về phía trước quá nhiều làm mất áp lực lên cơ tay trước.',
      'Thả rơi tạ nhanh ở pha hạ thay vì ghìm giữ có kiểm soát.',
    ],
  },
  Dumbbell_Bicep_Curl: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, hai tay cầm hai quả tạ đơn buông dọc thân người.',
      'Khép sát hai khuỷu tay vào mạn sườn, lòng bàn tay hướng vào nhau hoặc ngửa ra trước.',
      'Thở ra, cuộn tạ lên đồng thời xoay cổ tay cho lòng bàn tay ngửa lên phía vai.',
      'Siết chặt bắp tay trước trong một giây ở điểm cao nhất.',
      'Hít vào, từ từ hạ tạ xuống trở lại vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi cuộn tạ lên phía ngực, hít vào khi hạ tạ xuống hai bên đùi. Duy trì nhịp thở đều đặn và nhịp nhàng.',
    mistakes: [
      'Vung lắc cùi chỏ ra trước và ra sau khi cuộn tạ.',
      'Ưỡn thắt lưng ra sau mượn sức người để nhấc tạ nặng.',
      'Không hạ hết tầm tay làm cơ tay trước chưa được kéo giãn hoàn toàn.',
    ],
  },
  Alternate_Hammer_Curl: {
    steps: [
      'Đứng thẳng, hai tay cầm tạ đơn buông dọc thân, hai lòng bàn tay hướng vào nhau.',
      'Cố định khuỷu tay sát sườn, giữ nguyên hướng lòng bàn tay đối diện nhau.',
      'Thở ra, cuộn một quả tạ lên cao về phía vai như động tác vung búa.',
      'Dừng một nhịp ngắn ở đỉnh để siết cơ bắp tay và cơ cẳng tay.',
      'Hít vào, từ từ hạ tạ xuống và đổi sang cuộn tay bên kia.',
    ],
    breathing:
      'Thở ra khi cuộn quả tạ lên, hít vào khi hạ quả tạ xuống. Thở đều theo từng lượt cuộn luân phiên của mỗi tay.',
    mistakes: [
      'Xoay cổ tay khi nâng làm mất đặc trưng tác động của bài cuốn búa.',
      'Đung đưa thân người sang hai bên khi cuốn từng tay.',
      'Đẩy khuỷu tay lên cao về phía trước.',
    ],
  },
  Alternate_Incline_Dumbbell_Curl: {
    steps: [
      'Ngồi tựa lưng trên ghế dốc lên khoảng 45–60 độ, hai tay cầm tạ đơn buông thẳng xuống.',
      'Hai vai áp sát vào ghế, khuỷu tay hướng thẳng xuống sàn.',
      'Thở ra, cuộn một quả tạ lên về phía vai, xoay lòng bàn tay ngửa lên trên.',
      'Cảm nhận độ căng tối đa của bắp tay trước ở vị trí đỉnh.',
      'Hít vào, hạ tạ chậm rãi trở lại vị trí thả lỏng ban đầu rồi đổi tay.',
    ],
    breathing:
      'Thở ra khi cuộn tạ lên cao, hít vào khi hạ tạ xuống thả lỏng cánh tay. Thở đều đặn và nhịp nhàng theo từng bên tay.',
    mistakes: [
      'Nhấc vai hoặc nhấc lưng rời khỏi ghế tựa khi cuộn tạ.',
      'Đưa khuỷu tay về phía trước làm mất độ căng của đầu dài bắp tay.',
      'Chọn mức tạ quá nặng khiến động tác bị giật cục.',
    ],
  },
  Concentration_Curls: {
    steps: [
      'Ngồi trên mép ghế phẳng, hai chân mở rộng hơn vai, đặt một quả tạ đơn giữa hai chân.',
      'Một tay cầm tạ, đặt phần sau của bắp tay tựa chắc chắn vào mặt trong của đùi cùng bên.',
      'Thở ra, cuộn tạ lên về phía vai, chỉ cử động khớp khuỷu tay.',
      'Siết chặt cơ bắp tay trước trong một giây ở điểm tạ lên cao nhất.',
      'Hít vào, hạ tạ từ từ xuống đến khi cánh tay gần duỗi thẳng.',
    ],
    breathing:
      'Thở ra khi cuộn tạ lên phía vai, hít vào khi hạ tạ xuống. Thở đều theo nhịp chuyển động cô lập của từng tay.',
    mistakes: [
      'Nhấc khuỷu tay rời khỏi mặt trong đùi để lấy đà.',
      'Đung đưa thân trên để kéo quả tạ lên.',
      'Khóa thẳng đơ khớp khuỷu tay một cách đột ngột ở đáy động tác.',
    ],
  },
  Preacher_Curl: {
    steps: [
      'Ngồi vào bàn dốc tập tay trước, nách áp sát mép trên của đệm dốc.',
      'Đặt toàn bộ mặt sau cánh tay lên đệm, hai tay nắm thanh tạ đòn rộng bằng vai.',
      'Thở ra, dùng cơ tay trước cuộn thanh tạ lên phía vai.',
      'Giữ lại nửa giây ở đỉnh để siết chặt bắp tay.',
      'Hít vào, hạ thanh tạ xuống từ từ có kiểm soát đến khi tay gần duỗi thẳng.',
    ],
    breathing:
      'Thở ra khi cuộn thanh tạ lên cao, hít vào khi hạ thanh tạ xuống mặt đệm. Duy trì nhịp thở đều và chậm rãi.',
    mistakes: [
      'Hạ tạ quá nhanh và duỗi thẳng hết khớp khuỷu gây nguy cơ chấn thương gân cơ.',
      'Nhấc mông hoặc nhấc ngực rời khỏi đệm để mượn lực.',
      'Cuộn tạ quá cao vượt qua điểm trọng lực làm mất sức căng cơ.',
    ],
  },
  Standing_Biceps_Cable_Curl: {
    steps: [
      'Chỉnh ròng rọc cáp xuống vị trí thấp nhất, gắn thanh đòn thẳng hoặc lượn sóng.',
      'Đứng thẳng đối diện máy, hai tay nắm thanh đòn rộng bằng vai, lòng bàn tay ngửa.',
      'Giữ hai khuỷu tay khép sát hai bên mạn sườn.',
      'Thở ra, cuộn thanh đòn cáp lên phía ngực, siết chặt cơ tay trước.',
      'Hít vào, từ từ hạ thanh đòn trở lại vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi cuộn thanh cáp lên ngực, hít vào khi hạ thanh cáp xuống. Thở đều, giữ thân người đứng yên không nghiêng ngả.',
    mistakes: [
      'Ngả người ra sau để kéo cáp lên.',
      'Di chuyển khuỷu tay về phía trước quá nhiều.',
      'Thả tạ cáp rơi tự do làm giật cơ tay trước.',
    ],
  },
  Cable_Preacher_Curl: {
    steps: [
      'Đặt bàn dốc phía trước máy kéo cáp thấp, gắn thanh cầm vào dây cáp.',
      'Ngồi áp sát nách vào đệm dốc, hai tay nắm thanh cáp, cẳng tay đặt trên đệm.',
      'Thở ra, cuộn thanh cáp lên phía mặt bằng lực của cơ bắp tay trước.',
      'Siết chặt bắp tay trong một nhịp ngắn ở vị trí cao nhất.',
      'Hít vào, từ từ hạ thanh cáp xuống đến khi cánh tay gần duỗi thẳng.',
    ],
    breathing:
      'Thở ra khi cuộn cáp lên cao, hít vào khi hạ cáp xuống mặt đệm. Giữ nhịp thở đều đặn và kiểm soát lực cáp liên tục.',
    mistakes: [
      'Nhấc cánh tay rời khỏi đệm dốc khi kéo.',
      'Duỗi thẳng đơ khớp tay đột ngột khi tạ kéo xuống.',
      'Dùng quán tính cơ thể để giật cáp lên.',
    ],
  },
  Machine_Bicep_Curl: {
    steps: [
      'Chỉnh độ cao ghế máy sao cho khuỷu tay nằm thẳng hàng với trục quay của máy.',
      'Ngồi tựa ngực và đặt mặt sau cánh tay lên tấm đệm đỡ, hai tay nắm tay cầm.',
      'Thở ra, gập khuỷu tay cuộn tay cầm máy lên phía vai.',
      'Siết chặt cơ tay trước trong một giây ở điểm cao nhất.',
      'Hít vào, từ từ hạ tay cầm máy trở lại vị trí duỗi ban đầu.',
    ],
    breathing:
      'Thở ra khi cuộn tay cầm máy lên, hít vào khi hạ tay cầm trở về. Thở đều theo nhịp của máy, không nín thở.',
    mistakes: [
      'Khuỷu tay không khớp với trục quay của máy làm giảm hiệu quả và đau khớp.',
      'Nhấc vai lên hoặc rướn người về phía trước khi cuộn.',
      'Thả rơi tạ máy làm va đập mạnh các bánh tạ.',
    ],
  },
  Reverse_Barbell_Curl: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, hai tay nắm thanh tạ đòn với lòng bàn tay úp xuống.',
      'Khoảng cách hai tay rộng bằng vai, khuỷu tay khép sát hai bên hông.',
      'Thở ra, cuộn thanh tạ lên phía ngực bằng cách gập khuỷu tay, giữ cổ tay thẳng.',
      'Cảm nhận lực tác động mạnh vào cơ cẳng tay và bắp tay ngoài.',
      'Hít vào, hạ thanh tạ từ từ trở lại vị trí ban đầu trước đùi.',
    ],
    breathing:
      'Thở ra khi cuộn tạ lên với cổ tay úp, hít vào khi hạ tạ xuống. Thở đều đặn và giữ cổ tay cố định chắc chắn.',
    mistakes: [
      'Bẻ gập cổ tay khi cuộn gây đau khớp cổ tay.',
      'Đung đưa lưng và hông để lấy đà nâng tạ.',
      'Dùng tạ quá nặng khiến cổ tay không chịu nổi áp lực.',
    ],
  },
  'Palms-Up_Barbell_Wrist_Curl_Over_A_Bench': {
    steps: [
      'Quỳ gối cạnh ghế phẳng, đặt hai cẳng tay tựa lên mặt ghế sao cho cổ tay nhô ra ngoài mép ghế.',
      'Hai tay nắm thanh tạ đòn với lòng bàn tay ngửa lên trên.',
      'Hít vào, từ từ hạ cổ tay xuống thấp để thanh tạ lăn nhẹ xuống các ngón tay.',
      'Thở ra, cuộn các ngón tay nắm chặt tạ và gập cổ tay lên cao hết mức có thể.',
      'Giữ lại một nhịp ở đỉnh để siết cơ cẳng tay trong rồi lặp lại.',
    ],
    breathing:
      'Hít vào khi hạ cổ tay duỗi xuống, thở ra khi cuộn gập cổ tay lên cao. Thở đều và nhịp nhàng theo từng lượt cuộn cổ tay.',
    mistakes: [
      'Nhấc cẳng tay rời khỏi mặt ghế khi cuộn tạ.',
      'Dùng tạ quá nặng làm đau và viêm khớp cổ tay.',
      'Chuyển động giật cục thay vì cuộn chậm rãi và có kiểm soát.',
    ],
  },
  Triceps_Pushdown: {
    steps: [
      'Đứng đối diện máy cáp cao, hai tay nắm thanh đòn thẳng ngang tầm ngực, lòng bàn tay úp.',
      'Khép sát hai khuỷu tay vào hai bên mạn sườn, hơi nghiêng người về trước một chút.',
      'Thở ra, đẩy thanh đòn xuống dưới đến khi hai cánh tay duỗi thẳng hoàn toàn.',
      'Siết chặt cơ bắp tay sau trong một giây ở điểm thấp nhất.',
      'Hít vào, từ từ gập khuỷu tay đưa thanh đòn trở lại vị trí ngang ngực.',
    ],
    breathing:
      'Thở ra khi đẩy thanh đòn cáp xuống dưới, hít vào khi trả thanh đòn lên ngang ngực. Thở đều và giữ cố định hai khuỷu tay.',
    mistakes: [
      'Để khuỷu tay di chuyển ra trước và ra sau làm mất lực cô lập tay sau.',
      'Dùng trọng lượng cơ thể đè lên thanh đòn để đẩy tạ nặng.',
      'Đứng quá xa máy khiến góc đẩy bị sai lệch.',
    ],
  },
  'Triceps_Pushdown_-_Rope_Attachment': {
    steps: [
      'Gắn dây thừng vào ròng rọc cáp cao, hai tay nắm chặt hai đầu dây thừng.',
      'Đứng hơi nghiêng người về trước, khép chặt hai khuỷu tay vào sát mạn sườn.',
      'Thở ra, kéo đẩy dây thừng thẳng xuống dưới.',
      'Ở điểm cuối cùng, tách hai đầu dây thừng sang hai bên và khóa tay sau.',
      'Hít vào, từ từ trả dây thừng lên đến khi cẳng tay gập khoảng 90 độ.',
    ],
    breathing:
      'Thở ra khi đẩy và tách dây thừng xuống dưới, hít vào khi đưa dây thừng trở lại vị trí ban đầu. Thở đều đặn, giữ thân người ổn định.',
    mistakes: [
      'Không tách hai đầu dây sang hai bên ở điểm cuối làm giảm hiệu quả co cơ.',
      'Vung lắc khuỷu tay ra xa thân người.',
      'Thả tạ kéo giật ngược lên quá nhanh.',
    ],
  },
  'Triceps_Pushdown_-_V-Bar_Attachment': {
    steps: [
      'Gắn thanh chữ V vào máy cáp cao, hai tay nắm lấy hai cạnh của thanh chữ V.',
      'Cố định khuỷu tay sát sườn, giữ ngực ưỡn nhẹ và lưng thẳng.',
      'Thở ra, ấn thanh chữ V thẳng xuống dưới đến khi tay duỗi hết.',
      'Cảm nhận cơ tay sau siết chặt ở vị trí đáy động tác.',
      'Hít vào, đưa thanh chữ V lên chậm rãi đến vị trí cẳng tay song song sàn.',
    ],
    breathing:
      'Thở ra khi ấn thanh V xuống dưới, hít vào khi đưa thanh V lên cao. Thở đều và nhịp nhàng theo từng lần đẩy.',
    mistakes: [
      'Khóa cổ tay gập xuống dưới gây mỏi và đau cổ tay.',
      'Nhấc vai và đè cả người lên thanh cầm để đẩy tạ.',
      'Khuỷu tay bung mở ra hai bên khi đẩy.',
    ],
  },
  'EZ-Bar_Skullcrusher': {
    steps: [
      'Nằm ngửa trên ghế phẳng, hai tay cầm thanh tạ đòn EZ ở đoạn cong trong, duỗi thẳng tay trên ngực.',
      'Cố định vị trí hai khuỷu tay, hai cánh tay hơi nghiêng nhẹ về phía đầu.',
      'Hít vào, từ từ gập khuỷu tay hạ thanh tạ xuống về phía trán hoặc đỉnh đầu.',
      'Hạ tạ đến khi cẳng tay tạo góc khoảng 90 độ với bắp tay.',
      'Thở ra, dùng cơ tay sau duỗi thẳng cẳng tay trở lại vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi gập khuỷu hạ tạ về phía trán, thở ra khi duỗi tay đẩy tạ lên cao. Thở đều đặn và luôn kiểm soát chặt chẽ đường đi của tạ.',
    mistakes: [
      'Dang hai khuỷu tay sang hai bên thay vì giữ song song hướng thẳng.',
      'Di chuyển cả cánh tay về phía trước biến bài tập thành bài đẩy ngực.',
      'Hạ tạ quá nhanh gây nguy cơ va đập vào trán.',
    ],
  },
  Lying_Dumbbell_Tricep_Extension: {
    steps: [
      'Nằm ngửa trên ghế phẳng, mỗi tay cầm một quả tạ đơn giơ thẳng trên ngực.',
      'Hai lòng bàn tay hướng vào nhau, khuỷu tay giữ cố định tại chỗ.',
      'Hít vào, từ từ gập cẳng tay hạ tạ đơn xuống hai bên đầu ngang tai.',
      'Giữ bắp tay vuông góc hoặc hơi chếch nhẹ về phía sau đầu.',
      'Thở ra, dùng cơ tay sau duỗi thẳng cánh tay đưa tạ trở lại vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi hạ hai tạ đơn xuống cạnh đầu, thở ra khi duỗi tay nâng tạ lên. Thở đều và giữ nhịp chuyển động ổn định.',
    mistakes: [
      'Để khuỷu tay xòe rộng sang hai bên làm giảm áp lực vào tay sau.',
      'Đung đưa bắp tay để mượn đà nhấc tạ.',
      'Hạ tạ lệch hướng gây nguy hiểm cho vùng đầu và mặt.',
    ],
  },
  'Dumbbell_One-Arm_Triceps_Extension': {
    steps: [
      'Ngồi thẳng lưng trên ghế, một tay cầm tạ đơn giơ thẳng lên qua đầu.',
      'Tay còn lại có thể đặt lên bắp tay của tay cầm tạ để hỗ trợ giữ cố định.',
      'Hít vào, gập khuỷu tay hạ quả tạ xuống phía sau gáy một cách chậm rãi.',
      'Hạ đến khi cẳng tay gập sâu và cơ tay sau được kéo căng hoàn toàn.',
      'Thở ra, dùng cơ tay sau duỗi thẳng cánh tay nâng tạ trở lại vị trí trên đỉnh đầu.',
    ],
    breathing:
      'Hít vào khi hạ tạ ra sau đầu, thở ra khi duỗi tay đẩy tạ lên cao. Thở đều theo từng lượt tập của mỗi tay.',
    mistakes: [
      'Để khuỷu tay lắc lư hoặc trôi ra phía trước quá nhiều.',
      'Cúi gập cổ về phía trước khi tạ hạ ra sau gáy.',
      'Không hạ hết tầm tay làm cơ tay sau chưa được kích hoạt tối đa.',
    ],
  },
  Tricep_Dumbbell_Kickback: {
    steps: [
      'Đặt một đầu gối và một bàn tay lên ghế phẳng, giữ lưng thẳng song song với sàn.',
      'Tay còn lại cầm tạ đơn, kéo bắp tay lên sát mạn sườn và song song với thân người.',
      'Cố định khuỷu tay, thở ra và đá cẳng tay ra sau đến khi cánh tay thẳng hoàn toàn.',
      'Siết chặt cơ bắp tay sau trong một giây ở vị trí duỗi thẳng.',
      'Hít vào, từ từ gập cẳng tay trở lại góc 90 độ ban đầu.',
    ],
    breathing:
      'Thở ra khi đá cẳng tay ra sau, hít vào khi gập cẳng tay trở về. Thở đều và giữ thân người cố định, không xoay vặn.',
    mistakes: [
      'Hạ thấp khuỷu tay xuống làm mất đi góc tác động vào cơ tay sau.',
      'Vung tạ lấy đà thay vì dùng cơ tay sau siết lại.',
      'Xoay vặn lưng và vai khi đá tạ ra sau.',
    ],
  },
  'Dips_-_Triceps_Version': {
    steps: [
      'Nắm hai thanh xà kép, nhảy lên duỗi thẳng tay đỡ toàn bộ cơ thể.',
      'Giữ thân người thẳng đứng vuông góc với sàn, không nghiêng người về trước.',
      'Hít vào, gập khuỷu tay hạ người thẳng xuống đến khi cẳng tay và bắp tay tạo góc 90 độ.',
      'Giữ hai khuỷu tay khép sát thân người, hướng thẳng ra sau.',
      'Thở ra, dùng cơ tay sau đẩy mạnh thân người thẳng lên vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi gập khuỷu tay hạ người xuống, thở ra khi đẩy người thẳng lên. Động tác nặng cần hít sâu gồng bụng khi hạ rồi thở dứt khoát khi đẩy lên.',
    mistakes: [
      'Nghiêng người về trước quá nhiều biến bài tập thành chống xà tập ngực.',
      'Khuỷu tay xòe rộng sang hai bên gây đau khớp vai.',
      'Hạ người quá sâu làm căng giãn quá mức bao khớp vai.',
    ],
  },
  Bench_Dips: {
    steps: [
      'Ngồi trên mép ghế phẳng, hai tay đặt cạnh hông bám chắc mép ghế, ngón tay hướng về trước.',
      'Đưa mông ra khỏi ghế, hai chân duỗi thẳng hoặc gập gối đặt gót chân trên sàn.',
      'Hít vào, gập khuỷu tay hạ mông thẳng xuống sàn đến khi bắp tay song song sàn.',
      'Giữ lưng áp sát mép ghế, hai khuỷu tay luôn hướng thẳng ra sau.',
      'Thở ra, dùng cơ tay sau ấn mạnh tay đẩy người thẳng lên lại.',
    ],
    breathing:
      'Hít vào khi hạ người xuống, thở ra khi đẩy người thẳng lên. Thở đều đặn theo từng lần thực hiện.',
    mistakes: [
      'Để lưng cách quá xa mép ghế gây áp lực xấu lên khớp vai.',
      'Dang hai khuỷu tay sang hai bên thay vì khép thẳng ra sau.',
      'Nhún vai lên cổ khi hạ người xuống.',
    ],
  },
  Machine_Triceps_Extension: {
    steps: [
      'Chỉnh độ cao ghế máy sao cho khuỷu tay ngang hàng với trục quay của máy.',
      'Ngồi áp sát lưng vào ghế, đặt mặt sau cánh tay lên đệm đỡ, hai tay nắm tay cầm.',
      'Thở ra, dùng cơ tay sau duỗi thẳng cánh tay đẩy tay cầm về phía trước.',
      'Siết chặt cơ tay sau trong một giây ở điểm tay duỗi thẳng.',
      'Hít vào, từ từ gập khuỷu tay đưa tay cầm máy trở lại vị trí ban đầu.',
    ],
    breathing:
      'Thở ra khi đẩy tay cầm duỗi thẳng tay, hít vào khi gập tay trở về. Thở đều theo nhịp máy, không nín thở.',
    mistakes: [
      'Nhấc khuỷu tay rời khỏi đệm đỡ trong quá trình đẩy.',
      'Khóa cứng khớp khuỷu tay quá đột ngột khi duỗi hết cỡ.',
      'Thả rơi tạ máy làm va đập mạnh các đĩa tạ.',
    ],
  },
  'Push-Ups_-_Close_Triceps_Position': {
    steps: [
      'Vào tư thế chống đẩy, đặt hai bàn tay sát nhau ngay dưới ngực sao cho ngón cái và ngón trỏ chạm nhau tạo hình kim cương.',
      'Duỗi thẳng hai chân, gồng chắc cơ bụng và cơ mông giữ người thẳng từ đầu đến gót.',
      'Hít vào, gập khuỷu tay hạ người xuống đến khi ngực gần chạm vào hai bàn tay.',
      'Khép hai khuỷu tay sát vào thân mình, không xòe sang hai bên.',
      'Thở ra, dùng cơ tay sau ấn mạnh lòng bàn tay đẩy người thẳng lên.',
    ],
    breathing:
      'Hít vào bằng mũi khi hạ người xuống, thở ra bằng miệng khi đẩy người lên. Duy trì nhịp thở đều đặn, không nín thở.',
    mistakes: [
      'Võng lưng hoặc nhô mông lên cao làm sai tư thế đường thẳng.',
      'Xòe hai khuỷu tay sang hai bên gây đau cổ tay và khuỷu tay.',
      'Không hạ người đủ sâu hoặc chỉ cúi đầu thay vì hạ cả thân người.',
    ],
  },
  Barbell_Squat: {
    steps: [
      'Đặt thanh tạ lên phần cơ vai sau cổ, hai tay nắm chắc thanh tạ.',
      'Đứng hai chân rộng bằng vai hoặc hơn một chút, mũi chân hơi xoay ra ngoài.',
      'Hít sâu, gồng bụng, giữ lưng thẳng suốt động tác.',
      'Đẩy hông ra sau, gập gối hạ người xuống đến khi đùi song song sàn.',
      'Đạp đều hai bàn chân xuống sàn, đứng thẳng lên và thở ra.',
    ],
    breathing:
      'Hít sâu, gồng bụng trước khi hạ người để giữ lưng chắc. Giữ hơi qua đoạn khó nhất rồi thở ra khi đứng lên. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Đầu gối chụm vào trong thay vì theo hướng mũi chân.',
      'Cong lưng hoặc cúi người quá nhiều về trước.',
      'Nhấc gót chân khỏi sàn.',
    ],
  },
  Barbell_Full_Squat: {
    steps: [
      'Đặt thanh tạ đòn chắc chắn trên cơ cầu vai, hai chân rộng bằng vai hoặc rộng hơn nhẹ, mũi chân mở 30 độ.',
      'Hít sâu, gồng cứng cơ bụng, giữ lưng thẳng và mắt nhìn chếch về phía trước.',
      'Đẩy hông ra sau và gập gối, hạ người xuống sâu hơn mức đùi song song với sàn.',
      'Giữ vững tư thế ở đáy ngồi xổm sâu mà không để lưng dưới bị cụp.',
      'Thở ra, đạp mạnh gót chân và lòng bàn chân xuống sàn để đứng thẳng lên.',
    ],
    breathing:
      'Hít sâu gồng bụng trước khi hạ người để cố định cột sống. Giữ hơi qua điểm sâu nhất rồi thở ra khi đứng thẳng lên. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Cụp mông và cong tròn lưng dưới ở điểm ngồi sâu nhất.',
      'Nhấc gót chân rời khỏi mặt sàn khi hạ xuống sâu.',
      'Đầu gối sụp vào trong thay vì mở theo hướng mũi chân.',
    ],
  },
  Leg_Press: {
    steps: [
      'Ngồi vào máy đạp đùi, tựa sát toàn bộ lưng và mông vào đệm ghế.',
      'Đặt hai bàn chân lên bàn đạp rộng bằng vai, mũi chân hơi xoay nhẹ ra ngoài.',
      'Mở chốt an toàn, hít vào và từ từ gập gối hạ bàn đạp xuống đến khi gối tạo góc khoảng 90 độ.',
      'Giữ lưng dưới và mông luôn dính chặt vào đệm tựa, không để mông bị nhấc lên.',
      'Thở ra, đạp mạnh hai bàn chân đẩy bàn đạp lên lại nhưng không khóa cứng khớp gối.',
    ],
    breathing:
      'Hít vào khi hạ bàn đạp xuống về phía ngực, thở ra khi đạp bàn đạp lên cao. Với mức tạ nặng, hít sâu gồng bụng khi hạ rồi thở ra sau khi đẩy qua đoạn nặng. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Khóa thẳng cứng khớp đầu gối ở điểm đẩy cao nhất rất nguy hiểm cho khớp gối.',
      'Nhấc mông và cong thắt lưng khỏi đệm khi hạ tạ xuống quá sâu.',
      'Đặt bàn chân quá thấp trên bàn đạp khiến đầu gối chịu áp lực quá lớn.',
    ],
  },
  Leg_Extensions: {
    steps: [
      'Ngồi vào máy đá đùi, chỉnh lưng ghế sao cho khớp gối nằm ngay sát mép đệm và thẳng trục quay máy.',
      'Đặt mu bàn chân phía dưới thanh đệm tròn, hai tay nắm chặt tay cầm hai bên.',
      'Thở ra, dùng cơ đùi trước nâng cẳng chân lên đến khi chân gần thẳng hoàn toàn.',
      'Giữ lại một giây ở điểm cao nhất để siết cứng cơ đùi trước.',
      'Hít vào, từ từ hạ thanh đệm xuống trở lại vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi đá chân lên cao, hít vào khi hạ chân xuống vị trí ban đầu. Thở đều và nhịp nhàng theo từng lượt đá.',
    mistakes: [
      'Dùng quán tính giật cẳng chân lên nhanh làm hại khớp gối.',
      'Nhấc mông rời khỏi đệm ngồi khi đá tạ nặng.',
      'Chỉnh đệm chân quá cao lên cẳng chân hoặc quá thấp xuống bàn chân.',
    ],
  },
  Lying_Leg_Curls: {
    steps: [
      'Nằm úp trên máy móc đùi, chỉnh đệm tròn tạ nằm ngay phía sau mắt cá chân.',
      'Hai đầu gối đặt ngay ngoài mép đệm nằm, hai tay nắm chặt hai tay cầm phía trước.',
      'Áp sát hông xuống đệm, thở ra và cuộn cẳng chân lên hướng về phía mông.',
      'Siết chặt cơ đùi sau trong một giây ở điểm gập sâu nhất.',
      'Hít vào, từ từ hạ cẳng chân trở lại vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi móc gót chân lên sát mông, hít vào khi hạ chân duỗi ra. Thở đều và giữ hông luôn áp sát mặt đệm.',
    mistakes: [
      'Nhấc hông lên khỏi đệm khi cuộn tạ để mượn lực.',
      'Thả rơi tạ nhanh ở pha hạ làm giật khớp gối.',
      'Không gập hết tầm khiến cơ đùi sau chưa co thắt tối đa.',
    ],
  },
  Romanian_Deadlift: {
    steps: [
      'Đứng thẳng hai chân rộng bằng hông, hai tay nắm thanh tạ đòn buông trước đùi.',
      'Ưỡn ngực, khóa chặt bả vai, giữ lưng thẳng tự nhiên và đầu gối hơi chùng nhẹ cố định.',
      'Hít sâu gồng bụng, từ từ đẩy hông ra phía sau, cúi người đưa thanh tạ trượt dọc đùi xuống.',
      'Hạ tạ xuống ngang ống đồng đến khi cảm thấy cơ đùi sau và mông căng mạnh.',
      'Thở ra, siết cơ đùi sau và đẩy hông về phía trước để đứng thẳng người dậy.',
    ],
    breathing:
      'Hít sâu gồng chặt cơ bụng khi đẩy hông ra sau hạ tạ, thở ra khi siết mông đứng thẳng lên. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Cong tròn lưng dưới khi hạ tạ gây chấn thương cột sống thắt lưng.',
      'Gập đầu gối quá nhiều biến bài tập thành bài squat.',
      'Để thanh tạ trôi xa khỏi cẳng chân làm tăng áp lực lên lưng dưới.',
    ],
  },
  Barbell_Lunge: {
    steps: [
      'Đặt thanh tạ đòn lên vai sau cổ như tư thế squat, đứng thẳng hai chân rộng bằng hông.',
      'Hít vào, bước một bước dài về phía trước, giữ lưng thẳng và ngực ưỡn.',
      'Hạ người xuống theo phương thẳng đứng đến khi hai đầu gối gập khoảng 90 độ, gối sau gần chạm sàn.',
      'Đầu gối trước nằm thẳng hàng phía trên cổ chân, không vượt quá mũi chân.',
      'Thở ra, đạp mạnh gót chân trước xuống sàn đẩy người lùi về vị trí đứng thẳng ban đầu.',
    ],
    breathing:
      'Hít vào khi bước chân và hạ người xuống, thở ra khi đạp chân đứng dậy về vị trí cũ. Thở đều và giữ thăng bằng cơ thể tốt.',
    mistakes: [
      'Để đầu gối trước chúi quá xa về trước hoặc sụp vào trong.',
      'Cúi gập thân trên về phía trước làm mất thăng bằng.',
      'Bước bước quá ngắn khiến khớp gối phải chịu áp lực quá lớn.',
    ],
  },
  Dumbbell_Lunges: {
    steps: [
      'Đứng thẳng hai chân rộng bằng hông, hai tay cầm hai quả tạ đơn buông dọc thân người.',
      'Hít vào, bước một chân dài về phía trước, giữ thân trên luôn thẳng đứng.',
      'Hạ thấp cơ thể xuống đến khi đùi trước song song với sàn và gối sau gần chạm sàn.',
      'Thở ra, dùng lực của gót chân trước đẩy mạnh người trở lại vị trí ban đầu.',
      'Đổi sang bước chân đối diện và lặp lại chuyển động tương tự.',
    ],
    breathing:
      'Hít vào khi bước tới và hạ thấp trọng tâm, thở ra khi đẩy người đứng thẳng lên. Duy trì nhịp thở đều theo từng bước chân.',
    mistakes: [
      'Nghiêng ngả thân người sang hai bên khi bước chân.',
      'Đập đầu gối chân sau mạnh xuống sàn gây chấn thương.',
      'Bước bước chân quá hẹp làm hai chân giẫm trên cùng một đường thẳng gây mất thăng bằng.',
    ],
  },
  Dumbbell_Rear_Lunge: {
    steps: [
      'Đứng thẳng hai chân rộng bằng hông, hai tay cầm tạ đơn buông dọc hai bên đùi.',
      'Hít vào, bước một chân lùi dài ra phía sau, đặt mũi chân sau xuống sàn.',
      'Hạ thấp trọng tâm thẳng đứng xuống đến khi đùi chân trước song song với sàn.',
      'Thở ra, ấn mạnh gót chân trước xuống sàn để kéo thân người đứng thẳng dậy.',
      'Đưa chân sau về vị trí ban đầu rồi đổi sang thực hiện với chân kia.',
    ],
    breathing:
      'Hít vào khi bước lùi và hạ người xuống, thở ra khi đạp chân trước kéo người đứng lên. Thở đều và giữ vững trọng tâm cơ thể.',
    mistakes: [
      'Dồn toàn bộ trọng lượng vào chân sau thay vì dùng chân trước chịu lực.',
      'Ngả thân trên ra sau hoặc gập chúi về trước.',
      'Đầu gối trước bị lắc lư hoặc vẹo vào trong khi hạ người.',
    ],
  },
  Bodyweight_Squat: {
    steps: [
      'Đứng hai chân rộng bằng vai, mũi chân hơi xoay nhẹ ra ngoài khoảng 15–30 độ.',
      'Hai tay giơ ra trước ngực hoặc đan trước ngực để giữ thăng bằng.',
      'Hít vào, đẩy hông ra sau và gập gối hạ người xuống như tư thế ngồi ghế.',
      'Hạ xuống đến khi đùi song song với mặt sàn, giữ lưng thẳng và ngực mở.',
      'Thở ra, ấn đều hai bàn chân xuống sàn đứng thẳng người lên về tư thế ban đầu.',
    ],
    breathing:
      'Hít vào bằng mũi khi hạ người xuống, thở ra bằng miệng khi đứng thẳng lên. Duy trì nhịp thở đều đặn theo từng lần thực hiện.',
    mistakes: [
      'Nhấc gót chân rời khỏi sàn khi ngồi xuống.',
      'Hai đầu gối chụm vào trong thay vì hướng theo mũi chân.',
      'Cong gập lưng tôm khi ngồi xuống thấp.',
    ],
  },
  Bodyweight_Walking_Lunge: {
    steps: [
      'Đứng thẳng hai chân rộng bằng hông, hai tay chống hông hoặc thả lỏng dọc thân.',
      'Hít vào, bước một chân dài về phía trước và hạ thấp người xuống.',
      'Hạ đến khi đùi chân trước song song với sàn và đầu gối sau gần chạm sàn.',
      'Thở ra, ấn mạnh gót chân trước, bước tiếp chân sau lên phía trước vào nhịp lunge tiếp theo.',
      'Tiếp tục di chuyển liên tục theo từng bước đi có kiểm soát.',
    ],
    breathing:
      'Hít vào khi bước chân và hạ trọng tâm, thở ra khi đạp người bước tiến lên phía trước. Thở đều theo nhịp bước chân liên tục.',
    mistakes: [
      'Đi quá nhanh khiến các bước chân bị mất thăng bằng và đung đưa.',
      'Đầu gối chân trước xoay vẹo hoặc vượt quá xa mũi chân.',
      'Thân trên gập ngả về phía trước thay vì giữ thẳng đứng.',
    ],
  },
  Split_Squat_with_Dumbbells: {
    steps: [
      'Đứng cách ghế tập khoảng hai bước chân, đặt mu bàn chân sau lên mặt ghế.',
      'Hai tay cầm hai quả tạ đơn buông dọc thân, giữ lưng thẳng và ngực mở.',
      'Hít vào, từ từ gập gối chân trước hạ người thẳng xuống theo phương đứng.',
      'Hạ đến khi đùi chân trước song song với sàn, gối trước không vượt quá mũi chân.',
      'Thở ra, đạp mạnh gót chân trước xuống sàn đẩy người đứng thẳng lên.',
    ],
    breathing:
      'Hít vào khi hạ người xuống thấp, thở ra khi đạp chân trước đứng thẳng lên. Thở đều theo từng lượt tập của mỗi chân.',
    mistakes: [
      'Đặt chân trước quá gần ghế khiến đầu gối bị dồn áp lực lớn.',
      'Nghiêng thân người hoặc lắc lư mất thăng bằng khi hạ xuống.',
      'Dùng lực chân sau trên ghế để đẩy lên thay vì dùng chân trước.',
    ],
  },
  Narrow_Stance_Hack_Squats: {
    steps: [
      'Tựa lưng và vai chắc chắn vào đệm máy Hack Squat, hai bàn chân đặt trên bàn đạp hẹp hơn vai.',
      'Mở chốt an toàn của máy, giữ lưng thẳng và hai tay nắm tay cầm hai bên.',
      'Hít vào, từ từ gập gối hạ bàn trượt xuống đến khi đùi song song với bàn đạp.',
      'Cảm nhận lực căng tập trung vào phần cơ đùi trước bên ngoài.',
      'Thở ra, ấn mạnh hai bàn chân đẩy bàn trượt thẳng lên về vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi hạ bàn trượt xuống, thở ra khi đạp máy đẩy người lên. Tạ nặng cần hít sâu gồng bụng khi hạ rồi thở ra sau khi vượt qua điểm khó. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Khóa thẳng cứng khớp gối ở điểm đẩy cao nhất.',
      'Nhấc gót chân khỏi bàn đạp khi hạ người xuống thấp.',
      'Nhấc mông và thắt lưng rời khỏi đệm tựa của máy.',
    ],
  },
  Barbell_Hack_Squat: {
    steps: [
      'Đặt thanh tạ đòn trên sàn ngay phía sau gót chân, đứng hai chân rộng bằng vai.',
      'Ngồi xổm xuống giữ lưng thẳng, vươn hai tay ra sau nắm thanh tạ với lòng bàn tay hướng ra sau.',
      'Hít sâu gồng bụng, giữ ngực ưỡn và mắt nhìn chếch về phía trước.',
      'Thở ra, đạp mạnh chân xuống sàn kéo thanh tạ thẳng lên dọc phía sau đùi đến khi đứng thẳng.',
      'Hít vào, từ từ gập gối đẩy hông hạ thanh tạ trở lại sát sàn.',
    ],
    breathing:
      'Hít sâu gồng cứng cơ bụng trước khi kéo tạ lên, thở ra khi đứng thẳng người. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Cong tròn lưng dưới khi ngồi xổm xuống cầm tạ.',
      'Nhấc gót chân rời khỏi mặt sàn khi đạp tạ lên.',
      'Để thanh tạ va đập mạnh vào bắp chân khi kéo lên.',
    ],
  },
  Barbell_Hip_Thrust: {
    steps: [
      'Ngồi trên sàn, tựa phần lưng trên vào mép ghế dài, đặt thanh tạ đòn có đệm lót ngang hông.',
      'Co hai gối lại, đặt hai bàn chân rộng bằng vai trên sàn, hai tay giữ chắc thanh tạ.',
      'Hít vào gồng bụng, thở ra và đạp mạnh hai gót chân nâng hông lên cao.',
      'Nâng đến khi đùi và thân người tạo thành một đường thẳng song song với sàn, cẳng chân vuông góc sàn.',
      'Siết chặt cơ mông trong một giây ở đỉnh, rồi hít vào từ từ hạ hông xuống gần sàn.',
    ],
    breathing:
      'Thở ra khi đẩy hông lên cao siết mông, hít vào khi hạ hông xuống. Tạ nặng cần hít sâu gồng bụng trước khi đẩy rồi thở ra ở đỉnh. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Ưỡn quá đà ở lưng dưới thay vì dùng cơ mông để khóa hông.',
      'Đặt bàn chân quá xa hoặc quá gần khiến lực ăn vào đùi sau hoặc đùi trước.',
      'Ngửa cổ ra sau thay vì giữ cằm gập nhẹ nhìn về phía trước bụng.',
    ],
  },
  Barbell_Glute_Bridge: {
    steps: [
      'Nằm ngửa trên thảm sàn, co hai gối lại, hai bàn chân đặt phẳng trên sàn rộng bằng hông.',
      'Đặt thanh tạ đòn có đệm ngang qua xương hông, hai tay giữ thanh tạ.',
      'Hít vào siết cơ bụng, thở ra và ấn mạnh hai gót chân đẩy hông lên cao khỏi sàn.',
      'Nâng đến khi thân người từ vai đến đầu gối tạo thành một đường thẳng.',
      'Siết cứng cơ mông ở đỉnh trong một giây rồi hít vào hạ hông chạm nhẹ sàn.',
    ],
    breathing:
      'Thở ra khi nâng hông lên cao siết cơ mông, hít vào khi hạ hông xuống sàn. Thở đều đặn theo từng lần đẩy cầu mông.',
    mistakes: [
      'Ưỡn thắt lưng lên quá cao làm đau lưng dưới.',
      'Dùng mũi chân đạp thay vì đạp bằng gót chân.',
      'Để hai đầu gối chụm vào nhau khi đẩy hông lên.',
    ],
  },
  Pull_Through: {
    steps: [
      'Chỉnh ròng rọc cáp xuống vị trí thấp nhất, gắn tay cầm dây thừng.',
      'Đứng quay lưng lại máy kéo, hai chân mở rộng hơn vai, kéo dây thừng luồn qua giữa hai háng.',
      'Bước tiến lên vài bước để dây cáp có độ căng, hai tay giữ hai đầu dây trước hông.',
      'Hít vào, đẩy hông ra sau và gập người về phía trước, giữ lưng thẳng và gối chùng nhẹ.',
      'Thở ra, dùng cơ mông đẩy mạnh hông về phía trước và đứng thẳng người dậy.',
    ],
    breathing:
      'Hít vào khi đẩy hông ra sau kéo căng mông, thở ra khi siết mông đẩy hông về trước. Thở đều và giữ cơ bụng luôn gồng chắc.',
    mistakes: [
      'Gập đầu gối quá nhiều biến bài tập thành squat.',
      'Cong tròn lưng dưới khi cúi người về trước.',
      'Dùng cánh tay kéo dây thừng thay vì dùng lực đẩy của khớp hông.',
    ],
  },
  Thigh_Abductor: {
    steps: [
      'Ngồi vào máy mở hông, chỉnh hai miếng đệm tựa vào mặt ngoài của hai đầu gối.',
      'Ngồi tựa sát lưng vào ghế, hai bàn chân đặt lên bàn đạp đỡ, hai tay nắm tay cầm.',
      'Thở ra, dùng cơ mông dạng rộng hai đùi sang hai bên xa nhất có thể.',
      'Giữ lại một giây ở điểm mở rộng nhất để siết chặt cơ mông nhỡ.',
      'Hít vào, từ từ khép hai chân trở lại vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi dạng hai chân mở rộng sang bên, hít vào khi khép hai chân lại. Thở đều và giữ thân người ngồi yên trên ghế.',
    mistakes: [
      'Dùng quán tính giật hai chân sang hai bên.',
      'Nhấc mông hoặc ngả người lắc lư khi mở chân.',
      'Thả chân khép lại quá nhanh làm các đĩa tạ va đập mạnh.',
    ],
  },
  Leg_Lift: {
    steps: [
      'Chống hai bàn tay và hai đầu gối xuống thảm tạo tư thế bò bốn điểm.',
      'Hai tay đặt ngay dưới vai, hai đầu gối đặt ngay dưới hông, lưng giữ thẳng.',
      'Gồng chặt bụng, thở ra và đá một chân ra sau lên cao, giữ đầu gối gập 90 độ.',
      'Nâng đùi lên đến khi song song với sàn, siết chặt cơ mông trong một giây.',
      'Hít vào, từ từ hạ đầu gối xuống gần chạm sàn rồi tiếp tục thực hiện.',
    ],
    breathing:
      'Thở ra khi đá chân lên cao siết mông, hít vào khi hạ đầu gối xuống. Thở đều theo nhịp chuyển động của từng bên chân.',
    mistakes: [
      'Võng lưng dưới khi đá chân lên cao gây đau thắt lưng.',
      'Nghiêng lệch hông sang một bên thay vì giữ hông cân bằng.',
      'Đá chân quá nhanh và dùng quán tính thay vì cơ mông.',
    ],
  },
  Physioball_Hip_Bridge: {
    steps: [
      'Nằm ngửa trên thảm sàn, đặt hai bắp chân và gót chân lên đỉnh quả bóng thăng bằng.',
      'Hai tay duỗi thẳng dọc thân người, lòng bàn tay áp xuống sàn để giữ thăng bằng.',
      'Hít vào siết cơ bụng, thở ra và ấn gót chân xuống bóng đẩy hông lên cao.',
      'Nâng đến khi cơ thể tạo thành một đường thẳng từ vai đến gót chân.',
      'Hít vào, từ từ hạ hông xuống chạm nhẹ sàn và lặp lại.',
    ],
    breathing:
      'Thở ra khi nâng hông lên cao siết chặt cơ mông, hít vào khi hạ hông xuống sàn. Thở đều và tập trung giữ thăng bằng trên bóng.',
    mistakes: [
      'Để quả bóng lăn lắc lư mất kiểm soát do không siết cơ bụng.',
      'Ưỡn lưng quá mức làm áp lực dồn vào cột sống.',
      'Hạ hông rơi tự do xuống sàn.',
    ],
  },
  Kneeling_Squat: {
    steps: [
      'Đặt thanh tạ đòn lên vai sau cổ, quỳ gối trên thảm mềm với hai đầu gối rộng bằng vai.',
      'Thân người giữ thẳng đứng vuông góc với sàn, hai mu bàn chân áp xuống thảm.',
      'Hít vào, từ từ đẩy hông ra sau và hạ mông xuống gần chạm gót chân.',
      'Giữ lưng luôn thẳng tự nhiên và ngực mở trong suốt quá trình hạ.',
      'Thở ra, dùng cơ mông siết mạnh đẩy hông về phía trước trở lại tư thế quỳ thẳng.',
    ],
    breathing:
      'Hít vào khi hạ mông lùi về gót chân, thở ra khi siết cơ mông đẩy người quỳ thẳng dậy. Thở đều đặn và nhịp nhàng.',
    mistakes: [
      'Ưỡn thắt lưng ra sau quá mức ở tư thế đỉnh.',
      'Cong tròn lưng khi hạ mông ra sau.',
      'Không kê đệm êm dưới đầu gối làm đau khớp gối khi quỳ.',
    ],
  },
  Standing_Calf_Raises: {
    steps: [
      'Đứng nửa trước hai bàn chân lên bục máy nhún bắp chân, gót chân nhô ra ngoài.',
      'Đặt hai vai dưới hai đệm đỡ của máy, đứng thẳng người và nhả chốt an toàn.',
      'Hít vào, từ từ hạ thấp hai gót chân xuống dưới mép bục để kéo căng bắp chân.',
      'Thở ra, dùng sức của bắp chân nhón người thẳng lên cao hết mức có thể trên các đầu ngón chân.',
      'Giữ lại một giây ở điểm cao nhất để siết cơ bắp chân rồi lặp lại.',
    ],
    breathing:
      'Hít vào khi hạ gót chân xuống sâu kéo căng bắp chân, thở ra khi nhón gót chân lên cao. Thở đều và giữ đầu gối thẳng nhưng không khóa khớp.',
    mistakes: [
      'Nhún nhảy giật cục lấy đà thay vì nhón chậm rãi.',
      'Gập cong đầu gối để đẩy tạ lên thay vì dùng lực cổ chân.',
      'Không hạ gót chân đủ sâu làm giảm biên độ kéo giãn cơ bắp chân.',
    ],
  },
  Standing_Barbell_Calf_Raise: {
    steps: [
      'Đặt thanh tạ đòn lên vai sau cổ, đứng nửa trước hai bàn chân lên một bục gỗ hoặc đĩa tạ.',
      'Gót chân nhô ra ngoài mép bục, hai chân rộng bằng hông, giữ lưng thẳng.',
      'Hít vào, từ từ hạ gót chân xuống sâu đến khi bắp chân căng tối đa.',
      'Thở ra, ấn mạnh các đầu ngón chân nhón thẳng người lên cao hết mức.',
      'Dừng một nhịp ngắn ở đỉnh để siết cơ bắp chân rồi hạ xuống.',
    ],
    breathing:
      'Hít vào khi hạ gót chân xuống thấp, thở ra khi nhón người lên cao. Thở đều và giữ thăng bằng chắc chắn.',
    mistakes: [
      'Mất thăng bằng làm nghiêng ngả người khi nhón gót với tạ đòn.',
      'Khóa cứng khớp gối hoặc cong lưng khi nhón tạ.',
      'Biên độ chuyển động quá ngắn không nhón hết tầm ngón chân.',
    ],
  },
  Barbell_Seated_Calf_Raise: {
    steps: [
      'Ngồi trên ghế phẳng, kê nửa trước hai bàn chân lên một bục gỗ hoặc đĩa tạ trước mặt.',
      'Đặt thanh tạ đòn có bọc đệm êm lên phần đùi ngay phía trên đầu gối.',
      'Dùng hai tay giữ chắc thanh tạ, hít vào và hạ gót chân xuống sâu hết tầm.',
      'Thở ra, dùng cơ bắp chân nhón bàn chân lên cao nhất có thể.',
      'Siết cơ bắp chân trong một giây ở đỉnh rồi hạ gót chân xuống từ từ.',
    ],
    breathing:
      'Hít vào khi hạ gót chân xuống sâu, thở ra khi nhón gót chân lên cao. Thở đều đặn theo từng lần thực hiện.',
    mistakes: [
      'Không dùng đệm lót thanh tạ làm đau xương đùi.',
      'Nhấc mũi chân rời khỏi bục khi hạ gót.',
      'Nhún tạ quá nhanh làm tạ nảy trên đùi.',
    ],
  },
  Calf_Press_On_The_Leg_Press_Machine: {
    steps: [
      'Ngồi vào máy đạp đùi, tựa lưng và mông chắc chắn vào đệm ghế.',
      'Đặt nửa trước hai bàn chân lên mép dưới của bàn đạp, gót chân nhô ra ngoài tự do.',
      'Mở chốt máy, duỗi thẳng chân nhưng không khóa cứng khớp gối.',
      'Hít vào, từ từ gập cổ chân để bàn đạp hạ về phía người, kéo căng bắp chân.',
      'Thở ra, dùng mũi chân ấn mạnh bàn đạp ra xa, duỗi thẳng bàn chân.',
    ],
    breathing:
      'Hít vào khi gập cổ chân hạ bàn đạp, thở ra khi nhón mũi chân đẩy bàn đạp ra xa. Thở đều và giữ chốt an toàn ở vị trí phòng ngừa.',
    mistakes: [
      'Khóa thẳng cứng đầu gối khi tập làm tăng nguy cơ gãy ngược khớp gối.',
      'Trượt mũi chân khỏi bàn đạp rất nguy hiểm khi đang gánh tạ nặng.',
      'Biên độ nhón quá nông không ép được cơ bắp chân.',
    ],
  },
  Calf_Press: {
    steps: [
      'Ngồi vào máy đạp bắp chân chuyên dụng, chỉnh ghế tựa vừa vặn.',
      'Đặt nửa trước bàn chân lên bàn đạp, gót chân buông tự do bên ngoài mép.',
      'Thở ra, ấn mạnh các đầu ngón chân đẩy bàn đạp về phía trước hết tầm.',
      'Giữ lại một giây ở điểm căng nhất để siết chặt cơ bắp chân.',
      'Hít vào, từ từ thả gót chân lùi về sau để kéo căng toàn bộ bắp chân.',
    ],
    breathing:
      'Thở ra khi ấn mũi chân đẩy bàn đạp, hít vào khi thu bàn chân về kéo giãn cơ. Thở đều theo nhịp của máy.',
    mistakes: [
      'Dùng lực đùi để đạp thay vì chỉ cử động ở khớp cổ chân.',
      'Thả bàn đạp về quá nhanh làm giật gân gót chân.',
      'Mũi chân đặt không chắc chắn dễ bị trượt.',
    ],
  },
  Calf_Raise_On_A_Dumbbell: {
    steps: [
      'Đứng một chân lên bục gỗ hoặc bậc thang, nửa bàn chân trước đặt trên bục, gót chân thò ra ngoài.',
      'Một tay cầm một quả tạ đơn cùng bên chân tập, tay kia bám vào tường hoặc cột để giữ thăng bằng.',
      'Hít vào, từ từ hạ gót chân xuống thấp dưới mép bục để kéo căng cơ bắp chân.',
      'Thở ra, nhón bàn chân lên cao hết mức có thể trên các đầu ngón chân.',
      'Giữ lại một nhịp ở đỉnh rồi hạ xuống, hoàn thành hiệp rồi đổi chân.',
    ],
    breathing:
      'Hít vào khi hạ gót chân xuống kéo giãn, thở ra khi nhón gót chân lên cao. Thở đều theo từng lượt tập của mỗi chân.',
    mistakes: [
      'Dùng tay bám kéo người lên thay vì dùng lực bắp chân nhón.',
      'Lắc lư mất thăng bằng khi đứng trên một chân.',
      'Nhún nhanh giật cục làm mất kiểm soát cổ chân.',
    ],
  },
  Donkey_Calf_Raises: {
    steps: [
      'Đặt nửa trước hai bàn chân lên bục nhón, gót chân nhô ra ngoài.',
      'Gập người tại hông tạo góc 90 độ, tựa khuỷu tay hoặc tay lên bệ đỡ của máy.',
      'Đệm lưng hoặc người hỗ trợ đặt trọng lượng lên phần hông dưới.',
      'Hít vào, hạ thấp hai gót chân xuống sâu để kéo căng tối đa cơ bắp chân.',
      'Thở ra, nhón bàn chân đẩy gót chân lên cao hết mức có thể.',
    ],
    breathing:
      'Hít vào khi hạ gót chân xuống thấp, thở ra khi nhón gót chân lên cao. Thở đều và giữ lưng luôn thẳng tự nhiên.',
    mistakes: [
      'Cong gù lưng dưới khi cúi gập người.',
      'Gập duỗi đầu gối để nhấc tạ thay vì chỉ nhón khớp cổ chân.',
      'Chuyển động vội vã không giữ lại ở điểm nhón cao nhất.',
    ],
  },
  Plank: {
    steps: [
      'Nằm sấp trên thảm, chống hai cẳng tay xuống sàn sao cho khuỷu tay nằm ngay dưới vai.',
      'Chống hai mũi chân xuống sàn, nâng toàn bộ thân người lên khỏi mặt đất.',
      'Siết chặt cơ bụng, cơ mông và cơ đùi để giữ thân người thẳng tắp từ đầu đến gót chân.',
      'Mắt nhìn thẳng xuống sàn giữa hai bàn tay, giữ cổ thẳng tự nhiên.',
      'Duy trì tư thế ổn định và hít thở đều đặn trong suốt thời gian quy định.',
    ],
    breathing:
      'Thở đều, chậm rãi bằng mũi và miệng, tuyệt đối không nín thở. Gồng chặt cơ bụng nhưng vẫn giữ luồng không khí lưu thông tự nhiên.',
    mistakes: [
      'Võng lưng dưới xuống sàn gây đau và áp lực xấu lên cột sống thắt lưng.',
      'Chổng mông lên quá cao làm mất lực kích hoạt cơ bụng.',
      'Ngửa cổ lên hoặc cúi gập đầu làm mỏi cơ cổ gáy.',
    ],
  },
  Ab_Crunch_Machine: {
    steps: [
      'Ngồi vào máy gập bụng, đặt hai chân dưới đệm giữ, hai tay nắm tay cầm phía trên.',
      'Tựa sát lưng vào đệm ghế, mắt nhìn thẳng về phía trước.',
      'Thở ra, siết cơ bụng cuộn gập thân trên về phía trước xuống dưới.',
      'Giữ lại một giây ở điểm gập sâu nhất để cơ bụng co thắt tối đa.',
      'Hít vào, từ từ ngả người trở lại vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi cuộn gập bụng về phía trước, hít vào khi trở về vị trí tựa lưng ban đầu. Thở đều theo nhịp của máy, không nín thở.',
    mistakes: [
      'Dùng lực cánh tay kéo tay cầm xuống thay vì dùng cơ bụng gập người.',
      'Ngửa cổ giật cục khi gập làm đau đốt sống cổ.',
      'Thả tạ rơi nhanh về sau làm mất độ căng cơ liên tục.',
    ],
  },
  Ab_Roller: {
    steps: [
      'Quỳ hai đầu gối trên thảm mềm, hai tay nắm chặt hai tay cầm của con lăn bụng đặt sát trước gối.',
      'Siết chặt cơ bụng và cuộn nhẹ lưng trên, mắt nhìn xuống con lăn.',
      'Hít vào, từ từ lăn con lăn thẳng về phía trước, duỗi dài thân người ra xa.',
      'Lăn đến tầm cơ bụng vẫn còn kiểm soát được, không để lưng dưới bị võng.',
      'Thở ra, dùng cơ bụng siết mạnh cuộn người kéo con lăn trở lại vị trí ban đầu.',
    ],
    breathing:
      'Hít vào khi từ từ lăn con lăn ra xa, thở ra khi gồng cơ bụng cuộn kéo con lăn trở về. Thở đều và luôn giữ cơ bụng siết cứng để bảo vệ lưng dưới.',
    mistakes: [
      'Võng lưng dưới khi lăn ra xa gây đau nhói thắt lưng.',
      'Lăn ra quá xa vượt quá sức kiểm soát của cơ bụng khiến người bị sập xuống sàn.',
      'Dùng lực cánh tay kéo con lăn về thay vì siết cơ bụng cuộn người.',
    ],
  },
  Air_Bike: {
    steps: [
      'Nằm ngửa trên thảm, hai tay đặt nhẹ sau gáy hoặc cạnh thái dương, hai chân nâng lên khỏi sàn.',
      'Nâng vai và đầu lên khỏi mặt đất, siết nhẹ cơ bụng.',
      'Thở ra, xoay thân trên đưa khuỷu tay phải sang chạm nhẹ vào đầu gối trái đang co vào.',
      'Đồng thời duỗi thẳng chân phải ra phía trước tạo tư thế đạp xe trên không.',
      'Hít vào khi đổi bên, rồi thở ra xoay khuỷu tay trái chạm vào đầu gối phải.',
    ],
    breathing:
      'Thở ra mỗi khi xoay khuỷu tay chạm gối siết bụng chéo, hít vào ở nhịp chuyển đổi giữa hai bên. Duy trì nhịp thở liên tục và nhịp nhàng.',
    mistakes: [
      'Dùng hai tay kéo mạnh gáy về phía trước gây đau cổ.',
      'Xoay người quá nhanh và vội vã khiến cơ bụng chưa kịp siết.',
      'Hạ chân chạm sàn làm mất sức căng liên tục của vùng bụng.',
    ],
  },
  Cable_Seated_Crunch: {
    steps: [
      'Gắn tay cầm dây thừng vào ròng rọc cáp cao, quỳ gối trước máy cách khoảng một mét.',
      'Kéo hai đầu dây thừng xuống đặt hai bên mang tai hoặc dưới cằm.',
      'Cố định vị trí hông, thở ra và siết cơ bụng cuộn gập thân trên xuống về phía đùi.',
      'Cảm nhận các múi cơ bụng co lại tối đa trong một giây ở điểm gập sâu nhất.',
      'Hít vào, từ từ nâng thân người trở lại vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi cuộn gập thân người xuống siết bụng, hít vào khi nâng thân người trở lại vị trí ban đầu. Thở đều và giữ hông cố định.',
    mistakes: [
      'Ngồi thụt hông ra sau xuống gót chân để kéo tạ thay vì gập bụng.',
      'Dùng lực cánh tay kéo dây thừng thay vì dùng cơ bụng.',
      'Ưỡn lưng quá mức khi trở về vị trí bắt đầu.',
    ],
  },
  Decline_Crunch: {
    steps: [
      'Móc chặt hai chân vào đệm giữ của ghế dốc xuống, nằm ngửa lưng chạm mặt ghế.',
      'Đặt hai tay bắt chéo trước ngực hoặc đặt nhẹ cạnh mang tai.',
      'Thở ra, dùng cơ bụng cuộn nâng vai và lưng trên rời khỏi mặt ghế.',
      'Cuộn đến khi cơ bụng siết cứng, giữ lại nửa giây ở đỉnh.',
      'Hít vào, từ từ hạ lưng xuống trở lại mặt ghế nhưng không thả lỏng hoàn toàn.',
    ],
    breathing:
      'Thở ra khi cuộn gập người lên cao, hít vào khi hạ lưng xuống ghế. Thở đều đặn, tránh nín thở ở tư thế dốc ngược.',
    mistakes: [
      'Đan tay sau gáy rồi giật mạnh cổ khi gập người lên.',
      'Ngồi bật dậy quá cao biến bài gập bụng thành bài gập hông.',
      'Thả lưng rơi tự do xuống ghế làm mất sức căng cơ bụng.',
    ],
  },
  Decline_Reverse_Crunch: {
    steps: [
      'Nằm ngửa trên ghế dốc xuống, đầu ở phía trên cao, hai tay nắm chặt thanh vịn phía trên đầu.',
      'Co nhẹ hai đầu gối lại và nâng hai chân lên khỏi mặt ghế.',
      'Thở ra, dùng cơ bụng dưới cuộn nâng hông và lưng dưới rời khỏi mặt ghế về phía ngực.',
      'Siết chặt bụng dưới trong một nhịp ở điểm cuộn cao nhất.',
      'Hít vào, từ từ hạ hông và chân trở lại vị trí ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi cuộn nâng hông lên cao về phía ngực, hít vào khi từ từ hạ hông xuống. Thở đều và giữ chắc tay vịn.',
    mistakes: [
      'Vung vẩy chân lấy đà để nhấc hông lên.',
      'Hạ chân xuống quá sâu làm võng lưng dưới.',
      'Dùng lực cánh tay kéo giật người thay vì dùng cơ bụng dưới.',
    ],
  },
  Reverse_Crunch: {
    steps: [
      'Nằm ngửa trên thảm sàn, hai tay duỗi dọc thân người, lòng bàn tay áp xuống sàn.',
      'Co hai gối tạo góc 90 độ, nâng hai cẳng chân song song với mặt sàn.',
      'Thở ra, siết chặt cơ bụng dưới cuộn nâng hông và mông rời khỏi sàn về phía ngực.',
      'Giữ lại nửa giây ở điểm co thắt cao nhất, không để quán tính chi phối.',
      'Hít vào, hạ hông xuống từ từ chạm nhẹ mặt sàn có kiểm soát.',
    ],
    breathing:
      'Thở ra khi cuộn nâng hông lên khỏi mặt sàn, hít vào khi hạ hông xuống. Thở đều theo từng lần cuộn gập bụng ngược.',
    mistakes: [
      'Vung chân lấy đà khiến cơ bụng dưới không được kích hoạt.',
      'Ấn hai bàn tay quá mạnh xuống sàn để đẩy hông lên thay vì dùng cơ bụng.',
      'Thả hông rơi nhanh xuống sàn làm đau thắt lưng.',
    ],
  },
  'Knee_Hip_Raise_On_Parallel_Bars': {
    steps: [
      'Bước vào khung tập nâng bụng, đặt hai cẳng tay lên đệm đỡ, hai tay nắm chắc tay cầm.',
      'Lưng tựa sát vào đệm sau, hai chân buông thẳng tự nhiên xuống dưới.',
      'Gồng chắc bụng, thở ra và gập gối nâng hai đùi lên cao về phía ngực.',
      'Cuộn nhẹ xương chậu lên ở đỉnh để cơ bụng dưới co thắt tối đa.',
      'Hít vào, từ từ hạ hai chân xuống trở lại vị trí thẳng ban đầu có kiểm soát.',
    ],
    breathing:
      'Thở ra khi nâng gập đầu gối lên sát ngực, hít vào khi hạ chân xuống vị trí ban đầu. Thở đều đặn, không đung đưa người.',
    mistakes: [
      'Lắc lư đung đưa thân người để lấy đà vung chân lên.',
      'Rụt vai và cổ xuống đệm tựa làm mỏi cơ cổ và vai.',
      'Chỉ nâng đùi mà không cuộn hông khiến cơ bụng dưới ít được tác động.',
    ],
  },
  'Jackknife_Sit-Up': {
    steps: [
      'Nằm ngửa trên thảm, hai tay duỗi thẳng qua đầu, hai chân duỗi thẳng sát nhau.',
      'Hít vào chuẩn bị, gồng chặt toàn bộ cơ bụng.',
      'Thở ra, đồng thời nâng thân trên và hai chân lên tạo thành hình chữ V.',
      'Hai bàn tay vươn tới chạm nhẹ vào mũi chân hoặc cẳng chân ở điểm cao nhất.',
      'Hít vào, từ từ hạ thân trên và hai chân trở lại sàn có kiểm soát.',
    ],
    breathing:
      'Thở ra khi gập người và chân lên thành chữ V, hít vào khi hạ người xuống sàn. Thở đều đặn và nhịp nhàng.',
    mistakes: [
      'Vung tay và giật đầu mạnh để bật người dậy.',
      'Cong gập cổ quá mức gây đau nhức đốt sống cổ.',
      'Thả rơi người tự do xuống sàn làm va đập lưng.',
    ],
  },
  Dumbbell_Side_Bend: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, một tay cầm một quả tạ đơn buông dọc thân người.',
      'Tay còn lại đặt nhẹ sau gáy hoặc chống ngang hông, giữ lưng thẳng.',
      'Hít vào, từ từ nghiêng người sang bên tay cầm tạ đến khi cảm thấy cơ lườn đối diện căng.',
      'Thở ra, dùng cơ lườn bên đối diện siết mạnh kéo thân người đứng thẳng dậy.',
      'Nghiêng nhẹ thêm một chút sang phía bên kia để siết cơ hoàn toàn rồi lặp lại.',
    ],
    breathing:
      'Hít vào khi nghiêng thân người sang bên hạ tạ, thở ra khi siết cơ lườn kéo người đứng thẳng lên. Thở đều theo từng lượt nghiêng của mỗi bên.',
    mistakes: [
      'Cầm tạ cả hai tay cùng lúc làm triệt tiêu sức căng lệch bên của bài tập.',
      'Xoay vặn hông hoặc cúi gập người về phía trước thay vì nghiêng thẳng sang bên.',
      'Dùng tạ quá nặng gây chèn ép lệch bên lên các đốt sống thắt lưng.',
    ],
  },
  Standing_Cable_Wood_Chop: {
    steps: [
      'Chỉnh ròng rọc cáp lên vị trí cao nhất, gắn tay cầm đơn vào móc cáp.',
      'Đứng nghiêng một bên so với máy, hai chân rộng hơn vai, hai tay nắm chắc tay cầm.',
      'Bước ra xa để cáp có độ căng, hai tay duỗi thẳng về phía góc máy trên cao.',
      'Thở ra, xoay thân người và kéo cáp chéo từ trên cao xuống góc đùi đối diện.',
      'Hít vào, từ từ xoay thân người đưa tay cầm trở lại vị trí cao ban đầu.',
    ],
    breathing:
      'Thở ra khi kéo chém cáp chéo xuống góc đùi dưới, hít vào khi xoay người đưa cáp trở về vị trí cao. Thở đều và giữ hông ổn định.',
    mistakes: [
      'Gập khuỷu tay kéo cáp bằng tay thay vì dùng cơ bụng và cơ liên sườn xoay người.',
      'Xoay vặn đầu gối quá mức gây đau khớp gối.',
      'Dùng quán tính giật cáp nhanh làm mất thăng bằng cơ thể.',
    ],
  },
  Power_Clean: {
    steps: [
      'Đứng hai chân rộng bằng hông, hai tay nắm thanh tạ đòn ngoài đầu gối, lưng thẳng và ngực mở.',
      'Hít sâu gồng bụng, đạp mạnh chân kéo tạ lên qua đầu gối dọc sát cẳng chân.',
      'Bật mạnh hông và duỗi thẳng toàn thân đẩy tạ bay lên theo phương thẳng đứng.',
      'Nhanh chóng nhún gối hạ thấp trọng tâm, xoay nhanh khuỷu tay ra trước để đỡ tạ trên vai trước.',
      'Thở ra, đạp thẳng chân đứng dậy rồi hạ tạ an toàn xuống sàn.',
    ],
    breathing:
      'Hít sâu gồng chặt bụng trước khi kéo tạ lên khỏi sàn. Nín thở giữ hơi trong khoảnh khắc bộc phát lực và đón tạ, thở dứt khoát khi đứng thẳng lên. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Cong lưng dưới khi nhấc tạ từ sàn lên rất dễ chấn thương cột sống.',
      'Dùng tay kéo tạ lên thay vì dùng lực bật nổ của khớp hông và chân.',
      'Xoay khuỷu tay quá chậm khiến tạ đè vào cổ tay thay vì đặt trên vai trước.',
    ],
  },
  Power_Snatch: {
    steps: [
      'Đứng hai chân rộng bằng hông, nắm thanh tạ đòn với khoảng cách hai tay rất rộng.',
      'Hạ hông giữ lưng thẳng, ngực ưỡn, mắt nhìn thẳng về phía trước sàn.',
      'Hít sâu gồng bụng, đạp mạnh hai chân kéo tạ tăng tốc dọc sát thân người.',
      'Bật hông bùng nổ, kéo thanh tạ bay vút lên trên đồng thời nhún nhẹ gối khóa thẳng hai tay đón tạ trên đỉnh đầu.',
      'Thở ra, đứng thẳng người kiểm soát thanh tạ qua đầu rồi hạ tạ có kiểm soát.',
    ],
    breathing:
      'Hít sâu gồng bụng trước khi kéo tạ từ sàn. Giữ hơi qua pha giật nổ đưa tạ lên qua đầu rồi thở ra khi đứng thẳng khóa tạ. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Để thanh tạ văng quá xa khỏi thân người làm mất thăng bằng và hỏng động tác.',
      'Khóa khớp khuỷu tay không dứt khoát khi đón tạ trên đầu.',
      'Cong lưng khi nhấc tạ từ sàn.',
    ],
  },
  Push_Press: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, thanh tạ đòn đặt chắc trên xương đòn và vai trước.',
      'Hít sâu gồng cứng bụng, nhún nhẹ hai đầu gối xuống khoảng 10–15 cm.',
      'Đạp mạnh hai chân đứng thẳng dậy thật nhanh để mượn lực đẩy thanh tạ bay lên.',
      'Đồng thời dùng sức của vai và tay sau đẩy thanh tạ thẳng qua đỉnh đầu.',
      'Thở ra ở đỉnh khi tạ đã khóa thẳng, rồi hít vào từ từ hạ tạ trở lại vai trước.',
    ],
    breathing:
      'Hít sâu gồng bụng khi nhún gối lấy đà, thở mạnh ra khi đẩy tạ khóa thẳng qua đầu. Tạ nặng cần nén hơi ngắn qua pha bật lực rồi thở dứt khoát. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Nhún gối quá sâu biến bài tập thành squat đẩy vai làm mất lực bộc phát.',
      'Ưỡn thắt lưng ra sau quá nhiều khi đẩy tạ qua đầu gây đau lưng dưới.',
      'Không hãm lực khi hạ tạ làm tạ đập mạnh vào xương đòn.',
    ],
  },
  Kettlebell_Thruster: {
    steps: [
      'Đứng hai chân rộng bằng vai, giữ hai quả tạ ấm trước ngực ở tư thế ôm tạ sát thân.',
      'Hít sâu gồng bụng, đẩy hông ra sau và gập gối hạ người xuống tư thế squat sâu.',
      'Đạp mạnh hai chân đẩy người đứng thẳng dậy thật nhanh và bùng nổ.',
      'Mượn đà đứng lên đẩy hai quả tạ ấm thẳng lên cao qua đỉnh đầu và thở ra.',
      'Hít vào, hạ tạ ấm trở lại vị trí trước ngực đồng thời hạ người xuống nhịp squat tiếp theo.',
    ],
    breathing:
      'Hít sâu khi hạ người xuống squat, thở mạnh ra khi đạp chân đẩy tạ thẳng qua đầu. Duy trì nhịp thở liên tục theo chu kỳ của động tác.',
    mistakes: [
      'Tách rời động tác squat và đẩy vai làm mất đi sự phối hợp lực toàn thân.',
      'Đầu gối chụm vào trong hoặc nhấc gót chân khi squat.',
      'Đẩy tạ về phía trước thay vì đẩy thẳng trục trên đỉnh đầu.',
    ],
  },
  'Kettlebell_Turkish_Get-Up_Squat_style': {
    steps: [
      'Nằm ngửa trên sàn, một tay cầm tạ ấm giơ thẳng đứng lên trần nhà và khóa chặt cánh tay.',
      'Co chân cùng bên với tay cầm tạ, dùng chân đạp sàn xoay người chống cẳng tay rồi chống bàn tay kia lên.',
      'Nâng hông lên khỏi sàn, rút chân đối diện ra sau quỳ gối vững vàng.',
      'Nâng thân người thẳng dậy vào tư thế quỳ chân, rồi bước chân đứng thẳng hẳn lên.',
      'Đảo ngược từng bước một cách chậm rãi có kiểm soát để nằm trở lại sàn.',
    ],
    breathing:
      'Thở đều đặn và chậm rãi trong từng bước chuyển động, tuyệt đối không nín thở. Mắt luôn nhìn theo quả tạ ấm phía trên để giữ thăng bằng.',
    mistakes: [
      'Không nhìn theo tạ ấm khiến tạ bị nghiêng đổ gây chấn thương vai.',
      'Chùng khuỷu tay cầm tạ thay vì luôn khóa thẳng cánh tay.',
      'Thực hiện vội vã, bỏ qua các bước kiểm soát tư thế trung gian.',
    ],
  },
  'Two-Arm_Kettlebell_Clean': {
    steps: [
      'Đặt tạ ấm trên sàn phía trước hai chân, đứng hai chân rộng hơn vai.',
      'Đẩy hông ra sau gập người, hai tay nắm lấy quai tạ ấm, giữ lưng thẳng.',
      'Đạp chân và bật mạnh hông về phía trước đẩy tạ ấm bay lên sát thân người.',
      'Rút khuỷu tay lại và luồn hai tay đón tạ ấm êm ái trước ngực ở tư thế ôm tạ.',
      'Thở ra khi tạ vào vị trí trước ngực, rồi đẩy hông hạ tạ xuống vung ra sau.',
    ],
    breathing:
      'Hít vào khi hạ tạ vung ra sau háng, thở ra khi bật hông đưa tạ lên ngực. Thở đều và giữ nhịp thở đồng bộ với chuyển động của tạ ấm.',
    mistakes: [
      'Để tạ ấm đập mạnh vào cẳng tay hoặc ngực do không luồn tay đón tạ kịp thời.',
      'Cong lưng khi cúi người vung tạ ấm.',
      'Dùng lực cánh tay kéo tạ thay vì dùng lực bật hông.',
    ],
  },
  Tire_Flip: {
    steps: [
      'Đứng sát lốp xe lớn, hai chân mở rộng, hạ hông xuống tư thế squat sâu.',
      'Gài các ngón tay sâu vào dưới đáy lốp xe, ngực áp sát vào mặt lốp, lưng giữ thẳng.',
      'Hít sâu gồng bụng, đạp mạnh hai chân và bật hông nâng lốp xe lên khỏi sàn.',
      'Khi lốp lên ngang ngực, chuyển một đầu gối lên đỡ lốp và xoay tay chuyển sang tư thế đẩy.',
      'Thở ra, dùng toàn lực đẩy mạnh lốp xe lật nhào về phía trước.',
    ],
    breathing:
      'Hít sâu gồng chặt bụng trước khi nâng lốp khỏi mặt đất. Giữ hơi qua pha bật nâng rồi thở mạnh ra khi đẩy lốp lật về phía trước. Người huyết áp cao hoặc bệnh tim thở đều, không nín thở.',
    mistakes: [
      'Cong lưng khi nâng lốp xe nặng rất dễ gây chấn thương cột sống.',
      'Đứng quá xa lốp khiến lực đòn bẩy bị giảm và hại thắt lưng.',
      'Chuyển tay đẩy quá chậm khiến lốp trượt đè vào người.',
    ],
  },
  vi_burpee: {
    steps: [
      'Đứng thẳng hai chân rộng bằng vai, hai tay buông dọc thân người.',
      'Hạ người xuống tư thế ngồi xổm và chống hai bàn tay xuống sàn trước mặt.',
      'Bật nhảy hai chân ra sau về tư thế hít đất và hạ ngực chạm sàn.',
      'Đẩy người thẳng lên, đồng thời bật nhảy thu hai chân trở về sát hai bàn tay.',
      'Thở ra, bật nhảy thẳng lên cao hết mức có thể và vỗ hai tay qua đầu.',
    ],
    breathing:
      'Hít vào khi hạ người chống tay xuống sàn và hạ ngực, thở ra dứt khoát khi bật nhảy thu chân và nhảy lên cao. Duy trì nhịp thở liên tục, không nín thở.',
    mistakes: [
      'Võng lưng dưới khi bật chân ra sau ở tư thế chống đẩy.',
      'Tiếp đất bằng gót chân hoặc chân thẳng đơ gây chấn động mạnh lên khớp gối.',
      'Bỏ qua bước hạ ngực hoặc nhảy hời hợt làm giảm hiệu quả toàn diện.',
    ],
  },
  Jogging_Treadmill: {
    steps: [
      'Đứng hai chân trên thành máy chạy bộ, kẹp khóa an toàn vào vạt áo.',
      'Khởi động máy ở tốc độ đi bộ nhẹ nhàng rồi tăng dần lên tốc độ chạy chậm vừa sức.',
      'Bước đều lên thảm chạy, giữ thân người thẳng tự nhiên, mắt nhìn thẳng về phía trước.',
      'Tiếp đất nhẹ nhàng bằng nửa trước bàn chân hoặc giữa bàn chân, hai tay đánh nhịp nhàng.',
      'Giảm dần tốc độ máy về đi bộ chậm trong hai phút trước khi dừng hẳn.',
    ],
    breathing:
      'Thở đều đặn theo nhịp bước chạy, thường là hít vào trong hai bước và thở ra trong hai bước. Duy trì nhịp thở ổn định ở mức vừa đủ để vẫn có thể nói được câu ngắn.',
    mistakes: [
      'Cắm cúi nhìn xuống chân hoặc màn hình làm gập cổ và mất thăng bằng.',
      'Tiếp đất mạnh bằng gót chân gây áp lực lớn lên khớp gối và cột sống.',
      'Bám chặt hai tay vào thanh vịn khi đang chạy làm mất đi chuyển động tự nhiên.',
    ],
  },
  Walking_Treadmill: {
    steps: [
      'Đứng trên thảm máy chạy bộ, gắn khóa an toàn vào áo trước khi khởi động.',
      'Bật máy ở tốc độ vừa phải khoảng 4–5 km/h và chỉnh độ dốc nhẹ từ 2–5 phần trăm.',
      'Bước đi thẳng người, ngực mở, hai vai thả lỏng thoải mái.',
      'Đánh hai cánh tay tự nhiên theo nhịp bước chân để tăng hiệu quả đốt năng lượng.',
      'Hạ độ dốc và giảm tốc độ từ từ trong hai phút cuối để thả lỏng trước khi tắt máy.',
    ],
    breathing:
      'Hít sâu bằng mũi và thở ra đều đặn bằng miệng theo từng nhịp bước chân. Duy trì nhịp thở êm ái, giữ mức vận động vừa phải để trò chuyện bình thường.',
    mistakes: [
      'Bám chặt hai tay vào tay vịn làm giảm đáng kể lượng calo tiêu hao.',
      'Ngả người ra sau khi máy nâng độ dốc thay vì hơi rướn nhẹ trọng tâm về trước.',
      'Bước sải chân quá dài so với tốc độ đi làm mỏi khớp cổ chân.',
    ],
  },
  Bicycling_Stationary: {
    steps: [
      'Chỉnh độ cao yên xe sao cho khi đạp bàn đạp xuống điểm thấp nhất, đầu gối hơi chùng nhẹ khoảng 15 độ.',
      'Ngồi lên yên, hai bàn chân xỏ chắc vào đai giữ của bàn đạp.',
      'Hai tay nắm tay lái thả lỏng, giữ lưng thẳng và mắt nhìn về phía trước.',
      'Đạp bàn đạp theo vòng tròn đều đặn, kết hợp cả lực nhấn xuống và kéo lên.',
      'Duy trì tốc độ vòng quay ổn định và hạ nhẹ kháng lực trước khi dừng buổi tập.',
    ],
    breathing:
      'Thở đều đặn và nhịp nhàng theo từng vòng đạp xe, hít sâu bằng mũi và thở ra bằng miệng. Giữ nhịp thở ở mức vừa đủ để vẫn có thể nói được câu ngắn mà không bị hụt hơi.',
    mistakes: [
      'Chỉnh yên xe quá thấp khiến đầu gối bị gập sâu gây đau khớp gối.',
      'Gù lưng và gồng cứng hai vai khi cầm tay lái.',
      'Đạp tì toàn bộ bằng gót chân thay vì đặt nửa trước bàn chân lên bàn đạp.',
    ],
  },
  Recumbent_Bike: {
    steps: [
      'Chỉnh khoảng cách ghế ngồi sao cho khi duỗi chân xa nhất, đầu gối vẫn hơi chùng nhẹ.',
      'Ngồi tựa toàn bộ lưng vào đệm lưng êm ái, hai tay nắm hai tay vịn cạnh hông.',
      'Xỏ hai bàn chân chắc chắn vào bàn đạp phía trước.',
      'Đạp bàn đạp theo vòng tròn nhịp nhàng, giữ lưng luôn áp sát vào đệm tựa.',
      'Giảm dần lực cản của máy trong hai phút cuối để nhịp tim hạ về bình thường.',
    ],
    breathing:
      'Hít vào bằng mũi và thở ra đều đặn bằng miệng theo nhịp đạp chân. Giữ nhịp thở thư thái và ổn định, duy trì mức độ vận động nói chuyện được câu ngắn.',
    mistakes: [
      'Chỉnh ghế quá xa khiến chân phải rướn hết cỡ và lắc hông khi đạp.',
      'Nhấc lưng rời khỏi đệm tựa làm mất đi sự hỗ trợ nâng đỡ cột sống.',
      'Cài kháng lực quá nặng khiến khớp gối phải chịu lực ép quá lớn.',
    ],
  },
  Stairmaster: {
    steps: [
      'Bước lên các bậc thang của máy leo thang, chọn tốc độ bước ban đầu chậm rãi.',
      'Đứng thẳng người, mắt nhìn thẳng, hai tay đặt nhẹ lên thanh vịn để giữ thăng bằng.',
      'Bước từng bước chắc chắn, đặt trọn vẹn cả bàn chân lên từng bậc thang đang trượt xuống.',
      'Dùng lực cơ đùi và mông đẩy cơ thể bước lên bậc tiếp theo theo nhịp liên tục.',
      'Giảm tốc độ máy về mức chậm nhất trước khi bấm nút dừng hẳn và bước xuống.',
    ],
    breathing:
      'Thở sâu, đều đặn theo từng nhịp bước chân, hít vào bằng mũi và thở ra bằng miệng. Điều chỉnh tốc độ sao cho hơi thở gấp vừa phải và vẫn giữ được câu nói ngắn.',
    mistakes: [
      'Tì đè toàn bộ trọng lượng cơ thể lên tay vịn làm giảm hiệu quả đốt mỡ.',
      'Chỉ bước bằng đầu mũi chân khiến bắp chân bị căng cứng và mỏi nhanh.',
      'Cúi gập người về phía trước gây áp lực xấu lên cột sống thắt lưng.',
    ],
  },
  Elliptical_Trainer: {
    steps: [
      'Bước hai bàn chân lên hai bàn đạp của máy elip, hai tay nắm lấy hai tay cầm chuyển động.',
      'Đứng thẳng người, giữ ngực mở và mắt nhìn thẳng về phía trước.',
      'Đạp bàn chân theo quỹ đạo hình elip kết hợp đẩy và kéo hai tay cầm nhịp nhàng.',
      'Giữ toàn bộ lòng bàn chân tiếp xúc ổn định với mặt bàn đạp trong suốt quá trình tập.',
      'Giảm dần tốc độ chuyển động trong hai phút trước khi dừng máy và bước xuống.',
    ],
    breathing:
      'Thở đều đặn theo nhịp chuyển động tay chân, hít sâu bằng mũi và thở ra bằng miệng. Giữ nhịp thở ổn định ở mức vận động vừa sức, không nín thở.',
    mistakes: [
      'Nhấc gót chân lên liên tục khi đạp khiến bắp chân nhanh bị mỏi.',
      'Chỉ dùng lực chân mà thả lỏng hai tay cầm làm mất tác dụng vận động toàn thân.',
      'Nghiêng ngả thân người sang hai bên theo từng vòng đạp.',
    ],
  },
  vi_chay_bo: {
    steps: [
      'Khởi động kỹ các khớp cổ chân, gối và hông trước khi bắt đầu chạy ngoài trời.',
      'Bắt đầu bằng vài phút đi bộ nhanh hoặc chạy bước nhỏ để làm nóng cơ thể.',
      'Chạy với tư thế người hơi rướn nhẹ về phía trước, hai vai thả lỏng tự nhiên.',
      'Tiếp đất êm ái bằng nửa trước bàn chân hoặc giữa bàn chân, hai tay đánh nhẹ nhàng ngang hông.',
      'Chuyển dần sang đi bộ thả lỏng trong năm phút cuối trước khi dừng nghỉ hoàn toàn.',
    ],
    breathing:
      'Thở đều theo nhịp bước chân, có thể áp dụng nhịp hít vào hai bước và thở ra hai bước. Giữ nhịp thở sâu bằng cả mũi và miệng, duy trì ở mức còn nói được câu ngắn.',
    mistakes: [
      'Tiếp đất mạnh bằng gót chân làm tăng phản lực dội lên khớp gối và lưng.',
      'Gồng cứng vai và nắm chặt hai bàn tay làm tiêu hao thể lực nhanh.',
      'Chạy quá nhanh ngay từ đầu khiến tim đập quá nhanh và kiệt sức sớm.',
    ],
  },
  vi_dap_xe: {
    steps: [
      'Chỉnh yên xe đạp phù hợp với chiều cao để chân hơi chùng nhẹ khi bàn đạp ở điểm thấp nhất.',
      'Đội mũ bảo hiểm an toàn, ngồi lên xe và đặt nửa trước hai bàn chân lên bàn đạp.',
      'Đạp xe xuất phát ở tốc độ chậm rãi trên mặt đường bằng phẳng.',
      'Duy trì tốc độ vòng đạp đều đặn kết hợp quan sát giao thông xung quanh.',
      'Đạp chậm lại và thả lỏng chân trong vài phút cuối trước khi dừng xe.',
    ],
    breathing:
      'Thở đều đặn theo nhịp đạp xe, hít vào bằng mũi và thở ra bằng miệng. Duy trì hơi thở ổn định theo nhịp độ vừa phải, còn đủ sức nói được câu ngắn.',
    mistakes: [
      'Để yên xe quá thấp gây chèn ép và đau mỏi khớp gối khi đạp lâu.',
      'Cúi gằm mặt xuống bánh xe thay vì quan sát đường đi phía trước.',
      'Dùng líp xe quá nặng làm đầu gối phải gánh lực ép quá lớn.',
    ],
  },
  vi_nhay_day: {
    steps: [
      'Đứng thẳng người, hai tay cầm hai đầu cán dây ngang tầm hông, sợi dây nằm phía sau gót chân.',
      'Hai khuỷu tay khép sát thân người, cổ tay giữ nhiệm vụ quay dây.',
      'Quay dây vòng qua đầu và nhảy nhẹ lên khi sợi dây chạm gần sát mặt đất.',
      'Bật nhảy và tiếp đất nhẹ nhàng bằng nửa trước bàn chân, đầu gối hơi chùng nhẹ để giảm xóc.',
      'Duy trì nhịp nhảy đều đặn, không nhảy quá cao khỏi mặt đất.',
    ],
    breathing:
      'Thở đều đặn và nhịp nhàng theo từng nhịp nhảy của dây, hít vào bằng mũi và thở ra bằng miệng. Giữ nhịp thở thư thái, không nín thở trong lúc nhảy liên tục.',
    mistakes: [
      'Nhảy quá cao làm mất sức nhanh và tăng áp lực va đập lên khớp gối.',
      'Vung cả cánh tay để quay dây thay vì dùng cổ tay.',
      'Tiếp đất bằng cả bàn chân hoặc gót chân gây chấn động mạnh.',
    ],
  },
  vi_cheo_thuyen: {
    steps: [
      'Ngồi lên ghế trượt của máy chèo thuyền, cài chặt đai giữ bàn chân trên bàn đạp.',
      'Gập gối trượt người về trước nắm lấy tay kéo, giữ lưng thẳng và tay duỗi thẳng.',
      'Đạp mạnh hai chân đẩy người ra sau, khi chân gần thẳng thì ngả thân trên nhẹ ra sau.',
      'Thở ra, dùng cơ lưng kéo tay cầm về sát bụng dưới, khuỷu tay ép sát mạn sườn.',
      'Hít vào, từ từ duỗi tay, gập hông và co chân trượt người trở lại vị trí ban đầu.',
    ],
    breathing:
      'Thở ra dứt khoát khi đạp chân và kéo tay cầm về sát bụng, hít vào khi duỗi tay và trượt người trở lại phía trước. Duy trì nhịp thở nhịp nhàng theo chu kỳ kéo thuyền.',
    mistakes: [
      'Kéo tay cầm bằng cánh tay trước khi đạp thẳng chân làm mất lực phát từ chân.',
      'Gù lưng tôm trong suốt quá trình chèo thuyền gây đau lưng dưới.',
      'Co đầu gối quá sớm khi nhả về khiến tay cầm bị vướng vào đầu gối.',
    ],
  },
};
