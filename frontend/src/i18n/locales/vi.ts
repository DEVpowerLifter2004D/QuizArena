import dashboard from './vi/dashboard';
import progress from './vi/progress';
import profile from './vi/profile';
import settings from './vi/settings';
import learn from './vi/learn';
import learnHub from './vi/learnHub';
import learnDetails from './vi/learnDetails';
import session from './vi/session';
import results from './vi/results';
import review from './vi/review';
import auth from './vi/auth';
import landing from './vi/landing';
import battle from './vi/battle';
import editor from './vi/editor';

/** Vietnamese messages. Keys are the English source sentences. */
const vi = {
  // ── Shared ──
  'Try again': 'Thử lại',
  'Back to Home': 'Quay lại Trang chủ',
  'Close dialog': 'Đóng hộp thoại',
  'Back': 'Quay lại',
  'Next': 'Tiếp theo',
  'Previous': 'Trước',
  'Cancel': 'Hủy',
  'Save changes': 'Lưu thay đổi',
  'Saving…': 'Đang lưu…',
  'Loading…': 'Đang tải…',
  'Home': 'Trang chủ',
  'Learn': 'Học tập',
  'Battle': 'Thi đấu',
  'Progress': 'Tiến độ',
  'Profile': 'Hồ sơ',
  'Settings': 'Cài đặt',
  'Your learning workspace': 'Không gian học tập của bạn',
  'Explore quizzes, review due cards, practise your weak concepts and follow your recovery.':
    'Khám phá bộ câu hỏi, ôn tập thẻ đến hạn, luyện các khái niệm còn yếu và theo dõi quá trình tiến bộ.',
  'Create a room, invite friends and battle through a live quiz.':
    'Tạo phòng, mời bạn bè và thi đấu trực tiếp bằng bộ câu hỏi.',
  'See how much you have studied and what to focus on next.':
    'Xem mức độ học tập của bạn và nội dung cần tập trung tiếp theo.',
  'Your account, your learning and your match history.':
    'Tài khoản, quá trình học tập và lịch sử trận đấu của bạn.',
  'Your account, security and review reminders.':
    'Tài khoản, bảo mật và nhắc nhở ôn tập của bạn.',
  'Switch to Vietnamese': 'Chuyển sang tiếng Việt',
  'Switch to English': 'Chuyển sang tiếng Anh',
  'Change display language': 'Đổi ngôn ngữ hiển thị',
  'Skip to content': 'Chuyển đến nội dung chính',
  'QuizArena Home': 'Trang chủ QuizArena',

  // ── Top bar, account menu, notifications ──
  'Search quizzes': 'Tìm bộ câu hỏi',
  'Search public quizzes': 'Tìm kiếm bộ câu hỏi công khai',
  'Account menu for {{name}}': 'Menu tài khoản của {{name}}',
  'Your account': 'Tài khoản của bạn',
  'Account': 'Tài khoản',
  'Your learning and match history': 'Quá trình học tập và lịch sử trận đấu',
  'Account, security and alerts': 'Tài khoản, bảo mật và thông báo',
  'Sign out': 'Đăng xuất',
  'Notifications': 'Thông báo',
  'Close notifications': 'Đóng thông báo',
  'Review status unavailable': 'Không thể xem trạng thái ôn tập',
  'Review status unavailable. Open notifications.': 'Không thể xem trạng thái ôn tập. Mở thông báo.',
  'We could not check your review queue. Try again in a moment.':
    'Không thể kiểm tra hàng đợi ôn tập. Vui lòng thử lại sau ít phút.',
  'Checking your reviews…': 'Đang kiểm tra lịch ôn tập…',
  'One moment while we look at your queue.': 'Vui lòng chờ trong giây lát để kiểm tra hàng đợi.',
  'Time for your review!': 'Đã đến lúc ôn tập!',
  'Review now': 'Ôn tập ngay',
  "You're all caught up!": 'Bạn đã ôn tập xong tất cả!',
  'No questions are due right now.': 'Hiện không có câu hỏi nào đến hạn ôn tập.',
  'View review history': 'Xem lịch sử ôn tập',
  'notif.due_one': 'Bạn có {{count}} câu hỏi cần ôn tập.',
  'notif.due_other': 'Bạn có {{count}} câu hỏi cần ôn tập.',
  'notif.ready_one': '{{count}} câu hỏi cần ôn tập',
  'notif.ready_other': '{{count}} câu hỏi cần ôn tập',

  // ── Search dialog ──
  'FIND YOUR NEXT CHALLENGE': 'TÌM THỬ THÁCH TIẾP THEO',
  'Explore public quizzes': 'Khám phá bộ câu hỏi công khai',
  'Close quiz search': 'Đóng tìm kiếm bộ câu hỏi',
  'Search public quiz titles or creators': 'Tìm theo tên bộ câu hỏi công khai hoặc người tạo',
  'Search a quiz or creator…': 'Tìm bộ câu hỏi hoặc người tạo…',
  'Searches the public quiz collection. Open a quiz to choose a learning mode.':
    'Tìm trong bộ sưu tập công khai. Mở một bộ câu hỏi để chọn chế độ học.',
  'Loading public quizzes…': 'Đang tải bộ câu hỏi công khai…',
  'No quizzes match this search.': 'Không có bộ câu hỏi nào khớp với nội dung tìm kiếm.',
  'No public quizzes are available yet.': 'Chưa có bộ câu hỏi công khai nào.',
  'Open {{title}} in the Quiz Library': 'Mở {{title}} trong Thư viện bộ câu hỏi',
  'Open quiz': 'Mở bộ câu hỏi',
  'Showing 30 of {{matches}} matches. Narrow your search for more specific results.':
    'Đang hiển thị 30 trong tổng số {{matches}} kết quả. Thu hẹp từ khóa để có kết quả chính xác hơn.',
  'Open the full Quiz Library': 'Mở toàn bộ Thư viện bộ câu hỏi',
  'Search, create and manage quiz sets in the Quiz Library.':
    'Tìm kiếm, tạo và quản lý bộ câu hỏi trong Thư viện bộ câu hỏi.',
  'count.question_one': '{{count}} câu hỏi',
  'count.question_other': '{{count}} câu hỏi',
  'count.answer_one': '{{count}} câu trả lời',
  'count.answer_other': '{{count}} câu trả lời',
  'count.topic_one': '{{count}} chủ đề',
  'count.topic_other': '{{count}} chủ đề',
  'count.review_one': '{{count}} lượt ôn tập',
  'count.review_other': '{{count}} lượt ôn tập',
  'count.day_one': '{{count}} ngày',
  'count.day_other': '{{count}} ngày',

  // ── Navigation dock ──
  'Workspace navigation': 'Điều hướng không gian làm việc',
  'Open workspace navigation': 'Mở điều hướng không gian làm việc',
  'Coming in a later phase': 'Sẽ ra mắt ở giai đoạn sau',
  'NEXT CHAPTER': 'CHƯƠNG TIẾP THEO',
  '{{label}} is on the way.': '{{label}} sắp ra mắt.',
  '{{description}} You can view your live learning overview on Home.':
    '{{description}} Bạn có thể xem tổng quan học tập trực tiếp tại Trang chủ.',

  // ── Server reachability ──
  'We could not reach the arena server. Check your connection and try again.':
    'Không thể kết nối đến máy chủ QuizArena. Vui lòng kiểm tra đường truyền và thử lại.',
  'Please check the form and try again.': 'Vui lòng kiểm tra lại thông tin và thử lại.',
  'Your session has expired. Please sign in again.':
    'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'You do not have permission to do that.': 'Bạn không có quyền thực hiện thao tác này.',
  'That request could not be found.': 'Không tìm thấy yêu cầu này.',
  'That action conflicts with an existing record.': 'Thao tác này xung đột với dữ liệu hiện có.',
  'Too many attempts. Please wait a moment and try again.':
    'Bạn đã thử quá nhiều lần. Vui lòng chờ một lát và thử lại.',
  'The arena server hit a snag. Please try again in a moment.':
    'Máy chủ QuizArena gặp sự cố. Vui lòng thử lại sau ít phút.',
  'Something went wrong. Please try again.': 'Đã xảy ra lỗi. Vui lòng thử lại.',
  ...dashboard,
  ...progress,
  ...profile,
  ...settings,
  ...learn,
  ...learnHub,
  ...learnDetails,
  ...session,
  ...results,
  ...review,
  'No approved questions are available for this session.': 'Không có câu hỏi đã được duyệt cho phiên này.',
  'The session exceeds the supported 1,000-answer limit.': 'Phiên vượt quá giới hạn 1.000 câu trả lời được hỗ trợ.',
  'Duplicate question identities were returned.': 'Máy chủ trả về câu hỏi bị trùng.',
  'The server did not confirm this review.': 'Máy chủ chưa xác nhận lượt ôn tập này.',
  'Unrecognized session receipt': 'Xác nhận phiên không hợp lệ',
  'The quiz list could not load further. Please retry.': 'Không thể tải thêm danh sách bộ câu hỏi. Vui lòng thử lại.',
  ...auth,
  ...landing,
  ...battle,
  ...editor,
} as const;

export default vi;
