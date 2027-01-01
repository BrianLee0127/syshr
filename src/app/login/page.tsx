import { login } from "../actions";
import { Form } from "../form";
import { Icon, Logo } from "../icons";
import { PasswordInput } from "../password";
import { Leaves } from "./leaves";

export default function Login() {
  return (
    <div className="signin">
      <div className="signin-panel">
        <Leaves />
        <div className="signin-brand"><Logo /><p>Payroll and payslips</p></div>
        <div className="signin-card">
          <h1>Welcome back</h1>
          <p>Sign in to syshr payroll</p>
          <Form action={login} submit="Sign in">
            <div className="field">
              <label htmlFor="email">Email</label>
              <div className="box with-icon"><Icon name="mail" /><input id="email" name="email" type="email" autoComplete="username" required /></div>
            </div>
            <PasswordInput name="password" label="Password" autoComplete="current-password" icon />
          </Form>
        </div>
      </div>
    </div>
  );
}
