// ===================================
// PUBLIC QUIZ SETS PAGE
// Redesigned to match HomePage & LobbyPage
// ===================================

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { quizSetApi } from '../Quizset.api';
import styles from '../../../styles/PublicQuizSetsPage.module.scss';

export default function PublicQuizSetsPage() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch danh sách quiz sets công khai
  const { data: quizSets, isLoading, error } = useQuery({
    queryKey: ['publicQuizSets'],
    queryFn: quizSetApi.getPublicQuizSets,
  });

  // Filter quiz sets theo search term
  const filteredQuizSets = quizSets?.filter(qs =>
    qs.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    qs.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    qs.creatorUsername?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleViewDetail = (id: number) => {
    navigate(`/quiz-sets/${id}`);
  };

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Đang tải thư viện quiz...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <p>❌ Lỗi khi tải dữ liệu: {(error as Error).message}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Header Section */}
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.heroBadge}>🌐 COMMUNITY LIBRARY</div>
          <h1 className={styles.title}>
            <span className={styles.titleLine1}>THƯ VIỆN</span>
            <span className={styles.titleLine2}>QUIZ CÔNG KHAI</span>
          </h1>
          <p className={styles.subtitle}>
            Khám phá hàng ngàn bộ quiz được chia sẻ bởi cộng đồng
          </p>
        </div>

        <div className={styles.actions}>
          {/* Search Bar */}
          <div className={styles.searchBar}>
            <span className={styles.searchIcon}>🔍</span>
            <input
              type="text"
              placeholder="Tìm kiếm theo tên, mô tả, hoặc tác giả..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                className={styles.clearSearch}
                onClick={() => setSearchTerm('')}
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quiz Sets Section */}
      <div className={styles.quizSection}>
        <div className={styles.sectionHeader}>
          <h2>BỘ QUIZ CÔNG KHAI</h2>
          <span className={styles.quizCount}>
            {filteredQuizSets?.length || 0} / {quizSets?.length || 0} bộ quiz
          </span>
        </div>

        {filteredQuizSets && filteredQuizSets.length > 0 ? (
          <div className={styles.quizGrid}>
            {filteredQuizSets.map((quizSet) => (
              <div key={quizSet.id} className={styles.quizCard}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardCategory}>
                    {quizSet.categoryName || 'Tổng hợp'}
                  </div>
                </div>

                <h3 className={styles.cardTitle}>{quizSet.title}</h3>
                
                <p className={styles.cardDescription}>
                  {quizSet.description || 'Chưa có mô tả'}
                </p>

                <div className={styles.cardMeta}>
                  <div className={styles.metaItem}>
                    <span className={styles.metaIcon}>👤</span>
                    <span>{quizSet.creatorUsername || 'Anonymous'}</span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaIcon}>📝</span>
                    <span>{quizSet.questionCount} câu hỏi</span>
                  </div>
                </div>

                {quizSet.tags && quizSet.tags.length > 0 && (
                  <div className={styles.cardTags}>
                    {quizSet.tags.slice(0, 3).map((tag, idx) => (
                      <span key={idx} className={styles.tag}>
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  className={styles.btnExplore}
                  onClick={() => handleViewDetail(quizSet.id)}
                >
                  Khám Phá →
                </button>

                {/* Decorative glow */}
                <div className={styles.cardGlow}></div>
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              {searchTerm ? '🔍' : '📚'}
            </div>
            <h3>
              {searchTerm
                ? `Không tìm thấy kết quả cho "${searchTerm}"`
                : 'Chưa có bộ quiz công khai nào'}
            </h3>
            <p>
              {searchTerm
                ? 'Hãy thử tìm kiếm với từ khóa khác'
                : 'Hãy là người đầu tiên chia sẻ bộ quiz của bạn!'}
            </p>
            {searchTerm && (
              <button
                className={styles.btnClearSearch}
                onClick={() => setSearchTerm('')}
              >
                Xóa Tìm Kiếm
              </button>
            )}
          </div>
        )}
      </div>

      {/* Call to Action */}
      {quizSets && quizSets.length > 0 && (
        <div className={styles.ctaSection}>
          <h2>Bạn muốn chia sẻ kiến thức của mình?</h2>
          <p>Tạo bộ quiz của riêng bạn và chia sẻ với cộng đồng!</p>
          <button
            className={styles.btnCta}
            onClick={() => navigate('/my-quiz-sets')}
          >
            Tạo Bộ Quiz Của Tôi
          </button>
        </div>
      )}
    </div>
  );
}