import { useEffect, useState } from "react";
import {
  fetchGPAData,
  calculateCourseGPA
} from "../utils/gpaCalculator";

export default function GPATest() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function testGPA() {
      try {
        const rows = await fetchGPAData();

        console.log("Total dataset records:", rows.length);

        const courses = [
          { subject: "CS", number: "225" },
          { subject: "MATH", number: "257" },
          { subject: "STAT", number: "400" }
        ];

        const calculatedResults = courses.map(course =>
          calculateCourseGPA(
            rows,
            course.subject,
            course.number
          )
        );

        console.log("GPA results:", calculatedResults);

        setResults(calculatedResults);
      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    testGPA();
  }, []);

  if (loading) {
    return <h2>Loading GPA dataset...</h2>;
  }

  if (error) {
    return <h2>Error: {error}</h2>;
  }

  return (
    <div style={{ padding: "30px" }}>
      <h1>UIUC Historical GPA Test</h1>

      {results.map((course, index) => (
        <div key={index} style={{ marginBottom: "20px" }}>
          <h2>
            {course?.subject} {course?.number}
          </h2>

          {course ? (
            <>
              <p>
                Historical GPA:{" "}
                {course.historicalGPA.toFixed(2)}
              </p>

              <p>
                Total Students: {course.totalStudents}
              </p>

              <p>
                Records Used: {course.recordsUsed}
              </p>
            </>
          ) : (
            <p>No GPA data available.</p>
          )}
        </div>
      ))}
    </div>
  );
}
