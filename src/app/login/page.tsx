import { login } from "../actions";
import { Form } from "../form";
export default function Login() {
  return (
    <div className="card login">
      <h1>syshr payroll</h1>
      <Form action={login} submit="Sign in">
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      </Form>
    </div>
  );
}
