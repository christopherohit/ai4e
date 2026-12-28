/**
 * Mô hình ngôn ngữ nhỏ nhất có thể: đếm xem sau một đoạn từ thì từ nào hay đứng tiếp.
 * Dùng ở trang chủ để người đọc thấy "đoán từ tiếp theo" trước khi gặp mạng nơ-ron.
 */
export const END = '.';

/** Tục ngữ, ca dao Việt Nam (văn học dân gian). */
export const PROVERBS = `gần mực thì đen gần đèn thì rạng
có công mài sắt có ngày nên kim
ăn quả nhớ kẻ trồng cây
uống nước nhớ nguồn
một cây làm chẳng nên non ba cây chụm lại nên hòn núi cao
đi một ngày đàng học một sàng khôn
không thầy đố mày làm nên
học thầy không tày học bạn
tốt gỗ hơn tốt nước sơn
cái nết đánh chết cái đẹp
đói cho sạch rách cho thơm
giấy rách phải giữ lấy lề
thương người như thể thương thân
lá lành đùm lá rách
một con ngựa đau cả tàu bỏ cỏ
bầu ơi thương lấy bí cùng tuy rằng khác giống nhưng chung một giàn
công cha như núi thái sơn nghĩa mẹ như nước trong nguồn chảy ra
chị ngã em nâng
anh em như thể tay chân
kính trên nhường dưới
học ăn học nói học gói học mở
lời nói chẳng mất tiền mua lựa lời mà nói cho vừa lòng nhau
chim khôn kêu tiếng rảnh rang người khôn nói tiếng dịu dàng dễ nghe
thất bại là mẹ thành công
có chí thì nên
kiến tha lâu cũng đầy tổ
nước chảy đá mòn
lửa thử vàng gian nan thử sức
trăm nghe không bằng một thấy
trăm hay không bằng tay quen
biết thì thưa thốt không biết thì dựa cột mà nghe
ăn cỗ đi trước lội nước theo sau
ăn trông nồi ngồi trông hướng
nhai kỹ no lâu cày sâu tốt lúa
tấc đất tấc vàng
nhất nước nhì phân tam cần tứ giống
chuồn chuồn bay thấp thì mưa bay cao thì nắng bay vừa thì râm
đêm tháng năm chưa nằm đã sáng ngày tháng mười chưa cười đã tối
ráng mỡ gà có nhà thì giữ
mau sao thì nắng vắng sao thì mưa
cơn đằng đông vừa trông vừa chạy cơn đằng nam vừa làm vừa chơi
một miếng khi đói bằng một gói khi no
của ít lòng nhiều
máu chảy ruột mềm
bán anh em xa mua láng giềng gần
xa mặt cách lòng
thuận vợ thuận chồng tát biển đông cũng cạn
con hơn cha là nhà có phúc
ở hiền gặp lành
gieo gió gặt bão
cây ngay không sợ chết đứng
thuốc đắng dã tật sự thật mất lòng
mất lòng trước được lòng sau
đừng trông mặt mà bắt hình dong
đất lành chim đậu
nhà sạch thì mát bát sạch ngon cơm
một mặt người bằng mười mặt của
cái răng cái tóc là góc con người
nước đến chân mới nhảy
đứng núi này trông núi nọ
ếch ngồi đáy giếng coi trời bằng vung
thùng rỗng kêu to
đi với bụt mặc áo cà sa đi với ma mặc áo giấy
chọn mặt gửi vàng
ăn cây nào rào cây nấy
một điều nhịn chín điều lành
cái khó ló cái khôn
có thực mới vực được đạo
phòng bệnh hơn chữa bệnh
rừng vàng biển bạc
đông tay hơn hay làm
khéo ăn thì no khéo co thì ấm
năng nhặt chặt bị
góp gió thành bão
buôn có bạn bán có phường
có đi có lại mới toại lòng nhau
trăm năm bia đá thì mòn nghìn năm bia miệng hãy còn trơ trơ
con có cha như nhà có nóc
cá không ăn muối cá ươn con cãi cha mẹ trăm đường con hư
khôn ngoan đối đáp người ngoài gà cùng một mẹ chớ hoài đá nhau
muốn sang thì bắc cầu kiều muốn con hay chữ thì yêu lấy thầy
dốt đến đâu học lâu cũng biết`.split('\n');

export interface Guess { word: string; count: number; p: number }

export class NgramModel {
  private readonly tables: Map<string, Map<string, number>>[];

  constructor(sentences: readonly string[], readonly maxContext = 3) {
    this.tables = Array.from({ length: maxContext + 1 }, () => new Map());
    for (const sentence of sentences) {
      const words = [...sentence.split(' '), END];
      words.forEach((word, i) => {
        for (let n = 0; n <= maxContext && n <= i; n++) {
          const key = words.slice(i - n, i).join(' ');
          const row = this.tables[n].get(key) ?? new Map<string, number>();
          row.set(word, (row.get(word) ?? 0) + 1);
          this.tables[n].set(key, row);
        }
      });
    }
  }

  /** Phân phối từ tiếp theo khi chỉ được nhìn lại `context` từ. Không gặp đoạn đó bao giờ thì nhìn ngắn hơn. */
  next(words: readonly string[], context: number): { guesses: Guess[]; used: string[] } {
    for (let n = Math.min(context, words.length, this.maxContext); n >= 1; n--) {
      const used = words.slice(-n);
      const row = this.tables[n].get(used.join(' '));
      if (!row) continue;
      const total = [...row.values()].reduce((a, b) => a + b, 0);
      const guesses = [...row].map(([word, count]) => ({ word, count, p: count / total }))
        .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'vi'));
      return { guesses, used };
    }
    return { guesses: [{ word: END, count: 1, p: 1 }], used: [] };
  }
}
