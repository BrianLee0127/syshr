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
        <div className="signin-brand"><Logo /><p>Salary and payslips</p></div>
        <div className="signin-card">
          <h1>Welcome back</h1>
          <p>Sign in to SYS payroll</p>
          <Form action={login} submit="Sign in">
            <div className="field">
              <label htmlFor="username">Username</label>
              <div className="box with-icon"><Icon name="user" /><input id="username" name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required /></div>
            </div>
            <PasswordInput name="password" label="Password" autoComplete="current-password" icon />
          </Form>
        </div>
      </div>
    </div>
  );
}
