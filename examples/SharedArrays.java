// Java-Arrays: verschachtelt, unterschiedlich lang und gemeinsam referenziert.
void main() {
    int[] row = {2, 4, 6}; // @viz row center direction=E
    int[] other = {1, 3}; // @viz other E of row direction=E
    int[][] matrix = {row, other, row}; // @viz matrix N of row direction=E

    int[] alias = matrix[2];
    alias[1] = 99;
    System.out.println("matrix[0] und matrix[2] referenzieren dieselbe Zeile.");

    matrix[2] = new int[] {7, 8, 9, 10}; // @viz matrix[2] S of row direction=E
    row[0] = 42;
    System.out.println("Eine Zeile wurde ersetzt; alias verweist weiterhin auf row.");
}
