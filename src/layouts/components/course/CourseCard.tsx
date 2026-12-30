import { useLang } from '@renderer/lib/i18n';
import { MY_COURSE_BODY, MY_COURSE_SUB, courseText, sheetLines } from './courseCopy';
import { ArrowIcon } from './CourseIcons';
import styles from './CourseCard.module.css';

interface CourseCardProps {
  art: string | undefined;
  title: string;
  onClick: () => void;
  /** Its place on the page. */
  className?: string;
}

/** The 커스텀 코스 card (7519:74987): 뭐하지's 나만의 코스, and 혜화 꿀Pick's 뭐먹지 and 뭐사지. */
export function CourseCard({ art, title, onClick, className = '' }: CourseCardProps): JSX.Element {
  const lang = useLang();
  return (
    <button type="button" className={`${styles.courseCard} ${className}`} onClick={onClick}>
      <span className={styles.left}>
        {art && <img className={styles.art} src={art} alt="" draggable={false} />}
        <span className={styles.copy}>
          <span className={styles.eyebrow}>
            {courseText('My_Course_desc1', lang, MY_COURSE_SUB)}
          </span>
          <span className={`${styles.title} ${lang === 'ko' ? '' : styles.titleLong}`}>
            {title}
          </span>
          <span className={styles.body}>
            {sheetLines(courseText('My_Course_desc2', lang, MY_COURSE_BODY))
              .split('\n')
              .map((line, i) => (
                <span key={i} style={{ display: 'block' }}>
                  {line}
                </span>
              ))}
          </span>
        </span>
      </span>
      <ArrowIcon className={styles.arrow} />
    </button>
  );
}
